import { heldReset } from '@/lib/backend/reset-cookie'

import { ResetPasswordForm } from './reset-password-form'

/**
 * The new-password screen. It opens only over a reset in progress — the code
 * the person verified on the previous screen, held in an `httpOnly` cookie.
 * Without one (expired, or the screen opened directly) it shows the «invalid
 * or expired» card. No session is involved: a reset signs nobody in.
 */
const ResetPasswordPage = async () => <ResetPasswordForm held={(await heldReset()) !== null} />

export default ResetPasswordPage
