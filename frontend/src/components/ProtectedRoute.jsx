import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { firstAllowedAdminPath, hasPerm, isDeveloper } from '../utils/staffPermissions';
import PageLoader from './PageLoader';

export default function ProtectedRoute({
  children,
  roles,
  loginPath = '/login',
  superOnly = false,
  leadOnly = false,
  developerOnly = false,
  perm = '',
}) {
  const { user, loading, portal } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f6f8]">
        <PageLoader fill={false} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={loginPath} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={loginPath} replace />;
  }

  if (developerOnly && !isDeveloper(user)) {
    return <Navigate to={firstAllowedAdminPath(user)} replace />;
  }

  if (superOnly && user.role !== 'admin') {
    return <Navigate to={firstAllowedAdminPath(user)} replace />;
  }

  if (leadOnly && user.role === 'staff' && user.parent_staff_id) {
    return <Navigate to={firstAllowedAdminPath(user)} replace />;
  }

  if (perm && !hasPerm(user, perm)) {
    return <Navigate to={firstAllowedAdminPath(user)} replace />;
  }

  return children;
}
