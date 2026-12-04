import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/useAuth";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Downtimes from "./pages/Downtimes";
import Stats from "./pages/Stats";
import Users from "./pages/Users";
import Catalog from "./pages/Catalog";

function Protected() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <p style={{ padding: 24 }}>Завантаження…</p>;
  return user ? <Layout /> : <Navigate to="/login" replace />;
}

function AdminOnly() {
  const { user } = useAuth();
  return user.role === "admin" ? <Outlet /> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected />}>
        <Route path="/" element={<Downtimes />} />
        <Route path="/stats" element={<Stats />} />
        <Route element={<AdminOnly />}>
          <Route path="/users" element={<Users />} />
          <Route path="/catalog" element={<Catalog />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
