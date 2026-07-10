import { type FC } from 'react';
import { Navigate } from 'react-router-dom';

const IndexRedirect: FC = () => {
  return <Navigate to="/dashboard" replace />;
};

export default IndexRedirect;