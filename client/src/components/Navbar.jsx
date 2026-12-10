import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthProvider'
import './Navbar.css'

//Navigointipalkki sivun yläreunassa
export default function Navbar() {

  // Haetaan käyttäjän kirjautumistila ja uloskirjautumistoiminto
  const {user, logout, deleteAccount} = useAuth();

  // Hallitaan dropdown-valikon näkyvyyttä
  const [menuOpen, setMenuOpen] = useState(false);

  const location = useLocation();

  const [navbarOpen, setNavbarOpen] = useState(false);

  // Suljetaan molemmat valikot sivun vaihtuessa
  useEffect(() => {
      setMenuOpen(false);
      setNavbarOpen(false);
  }, [location.pathname]);

  // Käyttäjän uloskirjautuminen
  const handleLogout = async () => {
    try {
      await logout();
      setMenuOpen(false);
      window.location.href = '/';
    } catch (err) {
      console.error('Uloskirjautuminen epäonnistui', err);
    }
  };


  // Käyttäjätilin poistaminen vahvistuksen jälkeen
  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      'Haluatko varmasti poistaa tämän käyttäjätilin?'
    );

    if (!confirmed) return;

    try {
      await deleteAccount();
      setMenuOpen(false);
      window.location.href = '/';
    } catch (err) {
      console.error('Käyttäjätilin poistaminen epäonnistui:', err);
      alert('Käyttäjätilin poistaminen epäonnistui. Yritä uudelleen.');
    }
  };


  return (
    <nav className="navbar navbar-expand-lg bg-body-tertiary">
      <div className="container-fluid">

        <button 
          className="navbar-toggler" 
          type="button" 
          onClick={() => setNavbarOpen(!navbarOpen)}
          aria-expanded={navbarOpen} 
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className={`collapse navbar-collapse ${navbarOpen ? 'show' : ''}`} id="navbarSupportedContent">
          <ul className="navbar-nav navbar-center">
            <li className='nav-item'>
              <Link className='nav-link' to="/">
                Elokuvat
              </Link>
            </li>

            {user && (
              <>
                {/* Näytetään kirjautuneelle käyttäjälle */}
                <li className="nav-item">
                  <Link className="nav-link" to ="/ryhmat">
                  Ryhmät
                  </Link>
                </li>

                <li className="nav-item">
                  <Link className="nav-link" to ="/listat">
                  Listat
                  </Link>
                </li>
              </>
            )}
          </ul>

          <ul className='navbar-nav navbar-right'>
            {user ? (
              <li className = "nav-item dropdown">
                <button
                  className="nav-link dropdown-toggle"
                  type="button"
                  onClick={() => setMenuOpen(!menuOpen)}
                  aria-expanded={menuOpen}
                >
                  Oma tili
                </button>

                {menuOpen && (
                  <ul className = "dropdown-menu show">
                    <li>
                      <button
                        className="dropdown-item"
                        onClick={handleLogout}
                      >
                        Kirjaudu ulos
                      </button>
                    </li>

                    <li>
                      <button
                        className = "dropdown-item text-danger"
                        onClick={handleDeleteAccount}
                      >
                        Poista käyttäjätili
                      </button>
                    </li>
                  </ul>
                )}
              </li>
            ) : (
              <li className="nav-item">
                <Link className="nav-link" to="/Kirjautuminen">
                  Kirjaudu
                </Link>
              </li>
            )}

          </ul>
        </div>
      </div>
    </nav>
  )
}
