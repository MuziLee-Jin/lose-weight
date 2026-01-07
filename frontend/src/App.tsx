import './App.css'
import { TabBar } from 'antd-mobile'
import { AppOutline, EditSOutline, TeamOutline, UserOutline } from 'antd-mobile-icons'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import DashboardPage from './pages/DashboardPage'
import RecordPage from './pages/RecordPage'
import TeamPage from './pages/TeamPage'
import ProfilePage from './pages/ProfilePage'

function App() {
  const location = useLocation()
  const navigate = useNavigate()

  const tabs = [
    {
      key: '/',
      title: '首页',
      icon: <AppOutline />,
    },
    {
      key: '/record',
      title: '记一笔',
      icon: <EditSOutline />,
    },
    {
      key: '/team',
      title: '小队',
      icon: <TeamOutline />,
    },
    {
      key: '/profile',
      title: '我的',
      icon: <UserOutline />,
    },
  ]

  return (
    <div className="app-root">
      <main className="app-main">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/record" element={<RecordPage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </main>
      <TabBar
        activeKey={location.pathname}
        onChange={(path: string) => navigate(path)}
      >
        {tabs.map((item) => (
          <TabBar.Item key={item.key} icon={item.icon} title={item.title} />
        ))}
      </TabBar>
    </div>
  )
}

export default App
