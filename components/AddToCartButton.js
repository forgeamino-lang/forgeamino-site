'use client'

import toast from 'react-hot-toast'
import { useCart } from './CartContext'

// One-tap add to cart for newsletter issues (no trip through the shop).
export default function AddToCartButton({ product, className = '', children }) {
  const { addItem } = useCart()
  const unavailable = !product || !product.inStock || !(product.price > 0) || product.comingSoon
  function add() {
    if (unavailable) return
    addItem({
      id: product.id,
      slug: product.slug,
      name: product.name,
      qbo_name: product.qbo_name || product.name,
      price: product.price,
      image: product.image,
    })
    toast.success(`${product.name} added to cart`, {
      style: { background: '#0d1b2a', color: '#fff' },
      iconTheme: { primary: '#4fc3f7', secondary: '#0d1b2a' },
    })
  }
  return (
    <button type="button" onClick={add} disabled={unavailable} className={className}>
      {unavailable ? 'Out of stock' : (children || 'Add to cart')}
    </button>
  )
}
