import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router'
import RouteProgressBar from './components/RouteProgressBar'
import IntroPage from './pages/IntroPage'
import Home from './pages/Home'
import BeyondPage from './pages/BeyondPage'
import SystemPage from './pages/SystemPage'
import StoryHub from './pages/StoryHub'
import StoryChapter from './pages/StoryChapter'
import StoryScale from './pages/StoryScale'
import LabPage from './pages/LabPage'
import LabChapterPage from './pages/LabChapterPage'

const ScienceHub = lazy(() => import('./pages/ScienceHub'))
const ScienceLessonPage = lazy(() => import('./pages/ScienceLessonPage'))
const EarthPage = lazy(() => import('./pages/EarthPage'))

export default function App() {
  return (
    <>
      <RouteProgressBar />
      <Suspense
        fallback={
          <div className="science-route-fallback" role="status">
            正在打开科普观测站…
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<IntroPage />} />
          <Route path="/solar" element={<Home />} />
          <Route path="/beyond" element={<BeyondPage />} />
          <Route path="/system/:id" element={<SystemPage />} />
          <Route path="/story" element={<StoryHub />} />
          <Route path="/story/scale" element={<StoryScale />} />
          <Route path="/story/:id" element={<StoryChapter />} />
          <Route path="/lab" element={<LabPage />} />
          <Route path="/lab/:id" element={<LabChapterPage />} />
          <Route path="/science" element={<ScienceHub />} />
          <Route path="/science/:id" element={<ScienceLessonPage />} />
          <Route path="/earth" element={<EarthPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  )
}
