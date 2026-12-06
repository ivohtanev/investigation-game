import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { DeskScreen } from '@/modes/desk/DeskScreen'
import { BootScreen } from '@/modes/boot/BootScreen'
import { MenuScreen } from '@/modes/menu/MenuScreen'
import { PhoneAppScreen } from '@/phone/apps/PhoneAppScreen'
import { PhoneHomeScreen } from '@/phone/home/PhoneHomeScreen'
import { PhoneShell } from '@/phone/shell/PhoneShell'
import { CaseRoute } from './CaseRoute'
import { NotFoundScreen } from './NotFoundScreen'
import { paths } from './routes'

function PhoneIndexRedirect() {
  const { caseId } = useParams()
  if (!caseId) {
    return <Navigate to={paths.menu} replace />
  }
  return <Navigate to={paths.phoneHome(caseId)} replace />
}

export function App() {
  return (
    <Routes>
      <Route path={paths.boot} element={<BootScreen />} />
      <Route path={paths.menu} element={<MenuScreen />} />
      <Route path="/case/:caseId" element={<CaseRoute />}>
        <Route index element={<Navigate to="desk" replace />} />
        <Route path="desk" element={<DeskScreen />} />
        <Route path="phone" element={<PhoneShell />}>
          <Route index element={<PhoneIndexRedirect />} />
          <Route path="home" element={<PhoneHomeScreen />} />
          <Route path=":appId/*" element={<PhoneAppScreen />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  )
}

export default App
