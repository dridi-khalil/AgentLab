export function solved(finished, cart) {
  return finished === true && cart.length === 1 && cart[0] === 'Birch'
}
