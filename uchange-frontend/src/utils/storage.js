const ORDER_KEY = 'nexswap_orders'

export function saveOrder(order) {
  const orders = getOrders()
  orders.unshift({
    ...order,
    savedAt: Date.now(),
  })
  const trimmed = orders.slice(0, 50)
  localStorage.setItem(ORDER_KEY, JSON.stringify(trimmed))
}

export function getOrders() {
  try {
    const raw = localStorage.getItem(ORDER_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function updateOrderStatus(orderId, statusData) {
  const orders = getOrders()
  const idx = orders.findIndex((o) => o.id === orderId)
  if (idx !== -1) {
    orders[idx] = { ...orders[idx], ...statusData }
  } else {
    orders.unshift({
      ...statusData,
      id: orderId,
      savedAt: Date.now(),
    })
  }
  const trimmed = orders.slice(0, 50)
  localStorage.setItem(ORDER_KEY, JSON.stringify(trimmed))
}

export function clearOrders() {
  localStorage.removeItem(ORDER_KEY)
}

