import { useEffect, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import Landing from './pages/Landing'
import Dashboard from './pages/Dashboard'
import ConfirmEmail from './pages/ConfirmEmail'
import GroceryList from './pages/GroceryList'
import MealPlanner from './pages/MealPlanner'
import Inventory from './pages/Inventory'
import Profile from './pages/Profile'
import Navbar from './components/Navbar'
import supabase from './utils/supabase'
import AISmartWidget from './components/AISmartWidget'
import Swal from 'sweetalert2'
import {
  getOrCreateActiveList,
  createActiveList,
  getOrCreateProduct,
  addGroceryListItem,
  getUserPurchaseHabits,
  getAllProducts,
} from './utils/groceryListUtils'

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [theme, setTheme] = useState('light')
  const [alerts, setAlerts] = useState([])
  const [showAISmart, setShowAISmart] = useState(false)
  const [purchaseHistoryNames, setPurchaseHistoryNames] = useState([])

  useEffect(() => {
    // Check if user is logged in on app load
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      setUser(session?.user || null)
      setLoading(false)
    }

    getSession()

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user || null)
      }
    )

    return () => {
      subscription?.unsubscribe()
    }
  }, [])

  // fetch lightweight purchase history names for AI suggestions
  useEffect(() => {
    const fetchHistory = async () => {
      if (!user) {
        setPurchaseHistoryNames([])
        return
      }

      try {
        const habitIds = await getUserPurchaseHabits(user.id, 10)
        const products = await getAllProducts()
        const names = (habitIds || []).map(id => (products.find(p => p.product_id === id) || {}).product_name).filter(Boolean)
        setPurchaseHistoryNames(names)
      } catch (err) {
        console.error('Failed to fetch purchase history for AI widget', err)
      }
    }

    fetchHistory()
  }, [user])

  const handleAddFromAI = async (payload) => {
    if (!user) {
      Swal.fire('Sign in', 'Please sign in to add items to your grocery list', 'info')
      return
    }

    if (!payload || !payload.productName) return

    try {
      let list = await getOrCreateActiveList(user.id)
      if (!list) {
        list = await createActiveList(user.id)
      }

      const product = await getOrCreateProduct(payload.productName, payload.category || 'Other', payload.unitType || 'qty')
      await addGroceryListItem(list.list_id, product.product_id, payload.quantity || 1)

      Swal.fire('Added', `${product.product_name} added to your grocery list`, 'success')
      setShowAISmart(false)
    } catch (err) {
      console.error('Error adding item from AI widget', err)
      Swal.fire('Error', 'Failed to add item from AI assistant', 'error')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <Router>
      {user && <Navbar user={user} onLogout={() => supabase.auth.signOut()} alerts={alerts} onAlertsUpdate={setAlerts} />}
      <main className="pb-16 md:pb-0">
        <Routes>
          <Route path="/auth/confirm-email" element={<ConfirmEmail />} />
          <Route path="/profile" element={user ? <Profile user={user} onThemeChange={setTheme} onAlertsUpdate={setAlerts} /> : <Landing />} />
          <Route path="/grocery-list" element={user ? <GroceryList /> : <Landing />} />
          <Route path="/meal-planner" element={user ? <MealPlanner /> : <Landing />} />
          <Route path="/inventory" element={user ? <Inventory /> : <Landing />} />
          <Route path="/" element={user ? <Dashboard onAlertsUpdate={setAlerts} /> : <Landing />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {/* Floating AI Assistant test button (persistent) */}
      <button
        onClick={() => setShowAISmart(true)}
        title="Open AI Assistant"
        className="fixed right-6 bottom-6 z-50 bg-emerald-600 text-white rounded-full w-14 h-14 flex items-center justify-center shadow-lg hover:scale-105 transition"
      >
        🤖
      </button>

      <AISmartWidget
        isOpen={showAISmart}
        onClose={() => setShowAISmart(false)}
        onAddToList={handleAddFromAI}
        purchaseHistory={purchaseHistoryNames}
      />
    </Router>
  )
}

export default App