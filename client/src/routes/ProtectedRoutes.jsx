import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';

export default function ProtectedRoute({ children }) {

    const { user, loading } = useAuth();

    // Odotetaan kirjautumistilan tarkistamista
    if (loading) {
        return null;
    }

    // Ohjataan kirjautumaton käyttäjä etusivulle
    if (!user) {
        return <Navigate to="/" replace />;
    }

    return children;
}