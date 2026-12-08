import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';

export default function ProtectedRoute({ children }) {

    const { user, loading } = useAuth();
    const location = useLocation();

    // Odotetaan kirjautumistilan tarkistamista
    if (loading) {
        return null;
    }

    // Ohjataan kirjautumaton käyttäjä etusivulle
    if (!user) {
        return (
            <Navigate
                to="/kirjautuminen"
                state={{ from: location }}
                replace
            />
        );
    }

    return children;
}