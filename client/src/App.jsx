import { useState } from 'react'
import './App.css'
import Home from './pages/Home'
import LogIn from './pages/LogIn'
import Register from './pages/Register'
import NotFound from './pages/NotFound'
import Navbar from './components/Navbar'
import Header from './components/Header'
import Footer from './components/Footer'
import{ Routes,Route } from 'react-router-dom' //sivun polkua varten
import { AuthProvider } from './context/AuthProvider' //autentikointi ja auktorisointia varten
import MovieInfo from './pages/MovieInfo'
import Groups from './pages/Groups'
import GroupInfo from './pages/GroupInfo'
import List from './pages/List'
import ProtectedRoute from './routes/ProtectedRoutes'
import GroupInvite from './pages/GroupInvite'
import SharedList from './pages/SharedList'

function App() {

  return (
    <AuthProvider>
      <div className='App'>
        <Navbar />
        <Header />
        <div id="container">
          <Routes>
            <Route path="/" exact element={<Home />}/>
            <Route path="/kirjautuminen" exact element={<LogIn />}/>
            <Route path="/rekisterointi" exact element= {<Register />} />
            <Route path="/movies/:id" exact element={<MovieInfo />} />
            <Route path="/*" exact element={<NotFound />} />
            <Route path="/jaettu/:id" exact element={<SharedList />} />
            <Route path="/ryhmat" exact element= {
              <ProtectedRoute>
                <Groups/>
              </ProtectedRoute>
              }/>
            <Route path="/ryhmat/:id" exact element= {
              <ProtectedRoute>
                <GroupInfo/>
              </ProtectedRoute>
              }/>
            <Route path="/listat" exatc element={
              <ProtectedRoute>
                <List/>
              </ProtectedRoute>
              }/>
            <Route path="/ryhmat/kutsu/:token" element={
              <ProtectedRoute>
                <GroupInvite/>
              </ProtectedRoute>
            }/>
            <Route path="/*" exact element={<NotFound />} />
          </Routes>
        </div>
        <Footer />
      </div>
    </AuthProvider>
  )
}

export default App
