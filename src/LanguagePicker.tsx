import { Globe2 } from 'lucide-react'
import type { Lang } from './types.ts'
import { Picker } from './Picker.tsx'

export function LanguagePicker({ lang, onChange }: { lang: Lang; onChange: (lang: Lang) => void }) {
  return (
    <Picker<Lang>
      kind="language"
      label={lang === 'en' ? 'Interface language' : '界面语言'}
      icon={<Globe2 aria-hidden />}
      short={lang === 'en' ? 'EN' : '中文'}
      value={lang}
      onChange={onChange}
      choices={[
        { id: 'en', label: 'English' },
        { id: 'zh', label: '简体中文' },
      ]}
    />
  )
}
