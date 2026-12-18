import { useEffect, useRef, useState } from 'react'
import { Alert as NativeAlert, Text, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { formatDateISO, getTodayAR } from '@grana/money-logic'
import { Button } from '../ui/Button'
import { Spinner } from '../ui/Spinner'
import { getToken } from '../../lib/backend'
import { colors } from '../../lib/colors'
import { config as appConfig } from '../../lib/config'
import { useT } from '../../lib/locale-context'
import {
  JPEG_QUALITY,
  draftToPrefill,
  scanPhotoSize,
  toCatalog,
  type ScanCategory,
  type ScanOutcome,
} from '@grana/receipt-scan'
import { scanReceipt, warnScanFailure, type ReceiptScanConfig } from '../../lib/receipt-scan/client'

type Source = 'camera' | 'library'

type Props = {
  config: ReceiptScanConfig
  categories: ScanCategory[]
  /** Currencies of the account selected when the scan starts. */
  accountCurrencies: readonly ('ARS' | 'USD')[]
  onBusyChange: (busy: boolean) => void
  /** Called once per finished read; never when the person backs out of the picker. */
  onOutcome: (outcome: ScanOutcome) => void
  /**
   * Offer the camera/gallery chooser on its own as soon as this is true, once
   * per mounted form — the tab bar's Foto, as if «Escanear ticket» was tapped.
   */
  autoStart?: boolean
}

/**
 * «Escanear ticket»: camera or library → downsized JPEG → receipt service (with
 * the person's session) →
 * an outcome for the form. Nothing is kept: the picker's and the resizer's
 * files live in the OS cache, and the answer only reaches the form's fields.
 */
export function ReceiptScanButton({
  config,
  categories,
  accountCurrencies,
  onBusyChange,
  onOutcome,
  autoStart = false,
}: Props) {
  const t = useT()
  const [busy, setBusy] = useState(false)

  const run = async (source: Source): Promise<void> => {
    let photo: string | null
    try {
      photo = await pickPhoto(source)
    } catch (error) {
      warnScanFailure(`picking or resizing the photo: ${describe(error)}`)
      onOutcome({ kind: 'failed' })
      return
    }
    // Backed out of the camera or library, or denied the permission: nothing changes.
    if (photo === null) return

    setBusy(true)
    onBusyChange(true)
    try {
      const response = await scanReceipt({
        config,
        dataApiUrl: appConfig.neon.dataApiUrl,
        getToken,
        imageBase64: photo,
        today: formatDateISO(getTodayAR()),
        catalog: toCatalog(categories),
      })
      onOutcome(draftToPrefill(response, { categories, accountCurrencies }))
    } catch (error) {
      warnScanFailure(describe(error))
      onOutcome({ kind: 'failed' })
    } finally {
      setBusy(false)
      onBusyChange(false)
    }
  }

  // A native action sheet rather than our BottomSheet: the picker opens its own
  // modal, and launching it while an RN Modal is still dismissing fails on iOS.
  const choose = (): void => {
    NativeAlert.alert(t('transactions.receipt_scan.action'), undefined, [
      { text: t('transactions.receipt_scan.take_photo'), onPress: () => void run('camera') },
      { text: t('transactions.receipt_scan.pick_photo'), onPress: () => void run('library') },
      { text: t('transactions.receipt_scan.cancel'), style: 'cancel' },
    ])
  }

  const autoStartedRef = useRef(false)
  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return
    autoStartedRef.current = true
    choose()
    // `choose` only reads the translator; firing once is the point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart])

  if (busy) {
    return (
      <View
        accessibilityLiveRegion="polite"
        className="h-11 flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card"
      >
        <Spinner size="sm" color={colors.positive} />
        <Text className="text-sm font-semibold text-text">{t('transactions.receipt_scan.reading')}</Text>
      </View>
    )
  }
  return (
    <Button variant="secondary" size="sm" onPress={choose}>
      {t('transactions.receipt_scan.action')}
    </Button>
  )
}

function describe(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error'
}

async function pickPhoto(source: Source): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', quality: 1 }
  let result: ImagePicker.ImagePickerResult
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) return null
    result = await ImagePicker.launchCameraAsync(options)
  } else {
    // The system photo picker needs no library permission.
    result = await ImagePicker.launchImageLibraryAsync(options)
  }
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null

  // Measure the photo as rendered, not the picker's `width`/`height`: those can
  // be the stored, pre-rotation size, and the cap applies to the upright long
  // edge (a tall receipt is capped by its height).
  const upright = await ImageManipulator.manipulate(asset.uri).renderAsync()
  const size = scanPhotoSize(upright.width, upright.height)
  const image =
    size.width === upright.width
      ? upright
      : await ImageManipulator.manipulate(upright).resize(size).renderAsync()
  // Base64 rather than a file URI: see `scanReceipt`. The bytes only live in
  // memory for the request; nothing is written anywhere we keep.
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY, base64: true })
  if (!saved.base64) throw new Error('the resized photo came back without its bytes')
  return saved.base64
}
