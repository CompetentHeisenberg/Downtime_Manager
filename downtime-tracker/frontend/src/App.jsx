import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/useAuth";
import QueryError from "./components/QueryError";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Anomalies from "./pages/Anomalies";
import Downtimes from "./pages/Downtimes";
import Users from "./pages/Users";
import Catalog from "./pages/Catalog";

const Stats = lazy(() => import("./pages/Stats"));

function Protected() {
  const { user, isLoading, session } = useAuth();
  if (!user && session.isError) return <QueryError query={session} />;
  if (isLoading) return <p style={{ padding: 24 }}>Завантаження…</p>;
  return user ? (
    <Layout key={`${user.id}-${user.role}-${user.lineId}`} />
  ) : (
    <Navigate to="/login" replace />
  );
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
        <Route path="/" element={<Dashboard />} />
        <Route path="/equipment/:id" element={<Dashboard />} />
        <Route path="/downtimes" element={<Downtimes />} />
        <Route path="/anomalies" element={<Anomalies />} />
        <Route
          path="/stats"
          element={
            <Suspense fallback={<p>Завантаження статистики…</p>}>
              <Stats />
            </Suspense>
          }
        />
        <Route element={<AdminOnly />}>
          <Route path="/users" element={<Users />} />
          <Route path="/catalog" element={<Catalog />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
