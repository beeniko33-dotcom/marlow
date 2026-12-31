import { Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { HomePage } from "./pages/Home";
import { ExplorePage } from "./pages/Explore";
import { AlertsPage } from "./pages/Alerts";
import { SavedPage } from "./pages/Saved";
import { MessagesPage } from "./pages/Messages";
import { ThreadPage } from "./pages/Thread";
import { ProfilePage } from "./pages/Profile";
import { NikoCityPage } from "./pages/NikoCity";
import { FeedQAPage } from "./pages/FeedQA";

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/saved" element={<SavedPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/messages/:handle" element={<ThreadPage />} />
        <Route path="/u/:handle" element={<ProfilePage />} />
        <Route path="/niko-city" element={<NikoCityPage />} />
        <Route path="/feed-qa" element={<FeedQAPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
