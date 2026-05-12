import { Navigate, Route, Routes } from "react-router-dom";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import UserListPage from "./pages/UserListPage";
import UserDetailPage from "./pages/UserDetailPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/auth/register" element={<RegisterPage />} />
      <Route path="/sys_user_list.do" element={<Navigate to="/sys_user_list.do/" replace />} />
      <Route path="/sys_user_list.do/" element={<UserListPage />} />
      <Route path="/sys_user/:sysSegment" element={<UserDetailPage />} />
    </Routes>
  );
}
