import { Link, useNavigate, useParams } from 'react-router-dom'
import { DeskScene } from '@/desk/scene/DeskScene'
import { paths } from '@/app/routes'
import styles from './DeskScreen.module.css'

export function DeskScreen() {
  const { caseId } = useParams()
  const navigate = useNavigate()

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
              state: { phoneDirection: 'open', phoneFrom: 'desk' },
            })
          }
        />
      </div>
    </main>
  )
}
