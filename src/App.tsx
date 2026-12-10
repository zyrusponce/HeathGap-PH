import { lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from './components/common/ToastProvider'
import { BackendProvider } from './context/BackendContext'
import { AppLayout } from './layouts/AppLayout'

const Overview = lazy(() => import('./pages/Overview'))
const HealthcareMap = lazy(() => import('./pages/HealthcareMap'))
const GapAnalysis = lazy(() => import('./pages/GapAnalysis'))
const PriorityRanking = lazy(() => import('./pages/PriorityRanking'))
const ScenarioPlanning = lazy(() => import('./pages/ScenarioPlanning'))
const Reports = lazy(() => import('./pages/Reports'))
const DataSources = lazy(() => import('./pages/DataSources'))
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <BackendProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<Overview />} />
              <Route path="healthcare-map" element={<HealthcareMap />} />
              <Route path="gap-analysis" element={<GapAnalysis />} />
              <Route path="priority-ranking" element={<PriorityRanking />} />
              <Route path="scenario-planning" element={<ScenarioPlanning />} />
              <Route path="reports" element={<Reports />} />
              <Route path="data-sources" element={<DataSources />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BackendProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
