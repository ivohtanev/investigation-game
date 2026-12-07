import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EvidenceBoard } from '@/desk/board/EvidenceBoard'
import { CaseFile } from '@/desk/case-file/CaseFile'
import { DeskScene } from '@/desk/scene/DeskScene'
import type { PhoneRouteState } from '@/phone/navigation/usePhoneNavigation'
import { paths } from '@/app/routes'
import styles from './DeskScreen.module.css'

export function DeskScreen() {
  const { caseId } = useParams()
  const navigate = useNavigate()
  const [caseFileOpen, setCaseFileOpen] = useState(false)
  const [boardOpen, setBoardOpen] = useState(false)

  if (!caseId) {
    return null
  }

  return (
    <main className={styles.screen}>
      <header className={styles.chrome}>
        <Link className={styles.menuLink} to={paths.menu}>
          Меню
        </Link>
        <h1 className={styles.title}>Бюро</h1>
        <span className={styles.hint}>Отвори телефона</span>
      </header>

      <div className={styles.sceneWrap}>
        <DeskScene
          onOpenPhone={() =>
            navigate(paths.phoneHome(caseId), {
              state: {
                phoneDirection: 'open',
                phoneFrom: 'desk',
                phoneDepth: 1,
              } satisfies PhoneRouteState,
            })
          }
          onOpenCaseFile={() => setCaseFileOpen(true)}
          onOpenBoard={() => setBoardOpen(true)}
        />
      </div>

      {caseFileOpen && <CaseFile onClose={() => setCaseFileOpen(false)} />}
      {boardOpen && <EvidenceBoard onClose={() => setBoardOpen(false)} />}
    </main>
  )
}
