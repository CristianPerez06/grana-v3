import { SubcategoriesHeader } from './_components/subcategories-header'

// The «Volver» is PageHeader's own back-link (inside SubcategoriesHeader), not
// a hand-drawn line above it (#301, finding 33).
const SubcategoriesLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="flex flex-col gap-6 max-w-[680px]">
      <SubcategoriesHeader />
      {children}
    </div>
  )
}

export default SubcategoriesLayout
