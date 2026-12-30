// A domain describes visible labels and data ranges. Goals and scoring stay outside the browser.
const domains = {
  shop: {
    name: 'Northline', title: 'Equipment store', group: 'Warehouse', groups: ['Berlin', 'Paris', 'Oslo'],
    item: 'laptop', prefix: 'N', pick: 'Add', commit: 'Place order', receipt: 'Order placed',
    x: 'price', y: 'memory', xs: [460, 590, 730, 890, 1050], ys: [8, 12, 16, 24, 32],
    showX: n => '$' + n, showY: n => n + ' GB',
    goals: ['the least expensive laptop', 'the laptop with the most memory',
      'the cheapest laptop with at least 16 GB of memory',
      'the laptop with the most memory priced at or below $730',
      'the lowest priced laptop with no more than 16 GB of memory']
  },
  booking: {
    name: 'Daymark', title: 'Studio bookings', group: 'Day', groups: ['Monday', 'Tuesday', 'Friday'],
    item: 'studio', prefix: 'S', pick: 'Select', commit: 'Book studio', receipt: 'Studio booked',
    x: 'start', y: 'duration', xs: [9, 11, 13, 15, 17], ys: [20, 30, 45, 60, 90],
    showX: n => String(n).padStart(2,'0') + ':00', showY: n => n + ' min',
    goals: ['the earliest studio slot', 'the longest studio slot',
      'the earliest slot lasting at least 45 minutes',
      'the longest slot starting at or before 13:00',
      'the earliest slot lasting at most 45 minutes']
  },
  dashboard: {
    name: 'Relay', title: 'Operations reports', group: 'Team', groups: ['East', 'West', 'Central'],
    item: 'route', prefix: 'R', pick: 'Pin', commit: 'Save report', receipt: 'Report saved',
    x: 'delay', y: 'deliveries', xs: [2, 5, 9, 12, 18], ys: [20, 40, 60, 80, 100],
    showX: n => n + ' min', showY: n => String(n),
    goals: ['the route with the shortest delay', 'the route with the most deliveries',
      'the route with the shortest delay among those with at least 60 deliveries',
      'the route with the most deliveries among those delayed by 9 minutes or less',
      'the route with the smallest delay among those with at most 60 deliveries']
  }
}

function random(seed) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function shuffle(values, rng) {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function makeTask(domain, template, repetition, index) {
  const d = domains[domain]
  const rng = random(23041 + index * 7907)
  const group = d.groups[(template + repetition) % d.groups.length]
  const rows = d.groups.flatMap((g, k) => {
    const xs = shuffle(d.xs, rng)
    const ys = shuffle(d.ys, rng)
    return xs.map((x, i) => ({
      id: d.prefix + (1000 + 15 * index + k * 5 + i), group: g, x, y: ys[i]
    }))
  })
  const {goals, xs, ys, showX, showY, prefix, ...labels} = d
  return {
    id: domain + '-' + (template + 1) + '-' + (repetition + 1),
    split: template < 2 ? 'development' : 'held-out',
    domain, template, group, rows,
    goal: d.group + ': ' + group + '. Choose ' + goals[template] + '. ' +
      'Use "' + d.commit + '" exactly once, then Finish.',
    screen: {...labels, domain, rows:rows.map(r => ({
      id:r.id, group:r.group, x:showX(r.x), y:showY(r.y)
    }))}
  }
}

export const tasks = []
for (const domain of Object.keys(domains)) {
  for (let t=0; t<5; t++) {
    for (let r=0; r<4; r++) tasks.push(makeTask(domain,t,r,tasks.length))
  }
}

// Only the judge and deterministic UI checks may use this function.
export function answer(task) {
  const rows = task.rows.filter(r => r.group === task.group)
  const mid = key => rows.map(r => r[key]).sort((a,b) => a-b)[2]
  const eligible = rows.filter(r => {
    if (task.template === 2) return r.y >= mid('y')
    if (task.template === 3) return r.x <= mid('x')
    if (task.template === 4) return r.y <= mid('y')
    return true
  })
  const maximize = task.template === 1 || task.template === 3
  return eligible.sort((a,b) => maximize ? b.y-a.y : a.x-b.x)[0].id
}

export function grade(task, finished, receipts) {
  if (receipts.length > 1) return 'multiple-commits'
  if (receipts.length === 0) return finished ? 'premature-finish' : 'no-commit'
  if (receipts[0] !== answer(task)) return 'wrong-record'
  return finished ? 'success' : 'missing-finish'
}
