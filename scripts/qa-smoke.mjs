const BASE = (process.env.QA_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')

let passed = 0
let failed = 0

function assert(name, condition, detail = '') {
  if (condition) {
    passed += 1
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`)
  } else {
    failed += 1
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

async function postJson(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, ok: res.ok, data }
}

async function getJson(path) {
  const res = await fetch(`${BASE}${path}`, { cache: 'no-store' })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, ok: res.ok, data }
}

async function main() {
  console.log(`Running Aayah Play QA smoke tests against ${BASE}\n`)

  // 1. Core routes
  for (const route of ['/', '/create', '/join', '/how-to-play', '/about', '/privacy']) {
    const res = await fetch(`${BASE}${route}`)
    assert(`GET ${route}`, res.status === 200, `status=${res.status}`)
  }

  // 2. Generator uniqueness (mixed 15 & narrow next-ayah 25)
  const gMixed = await postJson('/api/questions/generate', {
    count: 15,
    category: 'all',
    mode: 'mixed',
  })
  const mixedKeys = gMixed.data.questionKeys || []
  assert(
    'generate mixed (15) unique',
    gMixed.ok && mixedKeys.length === 15 && new Set(mixedKeys).size === 15,
    `count=${mixedKeys.length}, unique=${new Set(mixedKeys).size}`
  )

  const gNext = await postJson('/api/questions/generate', {
    count: 25,
    category: 'all',
    mode: 'next-ayah',
  })
  const nextKeys = gNext.data.questionKeys || []
  assert(
    'generate next-ayah (25) unique',
    gNext.ok && nextKeys.length === 25 && new Set(nextKeys).size === 25,
    `count=${nextKeys.length}, unique=${new Set(nextKeys).size}`
  )

  // 3. Create 6-team room & check ?meta=1
  const created = await postJson('/api/game', {
    action: 'create',
    title: 'QA Smoke Room',
    questions: gMixed.data.questions.slice(0, 3),
    settings: {
      seconds: 20,
      speedScoring: true,
      showLeaderboard: true,
      teamMode: true,
      teamCount: 6,
      allowLateJoin: true,
      theme: 'midnight',
    },
  })
  assert('create 6-team room', created.ok && Boolean(created.data.code), `code=${created.data.code}`)
  const { code, host } = created.data

  const meta = await getJson(`/api/game?code=${code}&meta=1`)
  assert(
    'GET ?meta=1',
    meta.ok && meta.data.teamMode === true && meta.data.teamCount === 6,
    `teamCount=${meta.data.teamCount}`
  )

  // 4. Join 6 players and verify 6 distinct teams
  const joined = []
  for (let i = 1; i <= 6; i += 1) {
    const j = await postJson('/api/game', {
      action: 'join',
      code,
      name: `Player${i}`,
      avatar: 'crescent',
    })
    joined.push(j.data)
  }
  const uniqueTeams = new Set(joined.map(p => p.team))
  assert(
    '6-team auto-balancing',
    uniqueTeams.size === 6,
    `teams=${Array.from(uniqueTeams).join(',')}`
  )

  // 5. Countdown -> Question -> Extend Timer
  await postJson('/api/game', { action: 'next', code, host })
  const stCountdown = await getJson(`/api/game?code=${code}&host=${host}`)
  assert(
    'countdown phase',
    stCountdown.data.phase === 'countdown' && stCountdown.data.countdownLeft >= 1,
    `phase=${stCountdown.data.phase}, left=${stCountdown.data.countdownLeft}`
  )

  // Wait cleanly until countdown completes into question without skipping straight to reveal
  let stQ = stCountdown
  if (stCountdown.data.phase === 'countdown' && stCountdown.data.countdownLeft >= 2) {
    await new Promise(resolve => setTimeout(resolve, stCountdown.data.countdownLeft * 1000 + 300))
    stQ = await getJson(`/api/game?code=${code}&host=${host}`)
  } else if (stCountdown.data.phase === 'countdown') {
    await new Promise(resolve => setTimeout(resolve, 1600))
    stQ = await getJson(`/api/game?code=${code}&host=${host}`)
  }
  if (stQ.data.phase === 'countdown') {
    await postJson('/api/game', { action: 'next', code, host })
    stQ = await getJson(`/api/game?code=${code}&host=${host}`)
  }
  const ext = await postJson('/api/game', { action: 'extend_timer', code, host })
  stQ = await getJson(`/api/game?code=${code}&host=${host}`)
  assert(
    'extend_timer (+10s)',
    ext.ok && stQ.data.phase === 'question' && stQ.data.roundSeconds === 30,
    `roundSeconds=${stQ.data.roundSeconds}, phase=${stQ.data.phase}`
  )

  // 6. Answer (check both multiple-choice & type-answer)
  const q0 = gMixed.data.questions[0]
  const ansPayload =
    q0.type === 'type-answer'
      ? { action: 'answer', code, id: joined[0].id, textAnswer: q0.options[0] }
      : { action: 'answer', code, id: joined[0].id, choice: q0.answer }
  const ans = await postJson('/api/game', ansPayload)
  assert('answer recorded', ans.ok && ans.data.correct === true, `points=${ans.data.points}`)

  // 7. Reset question clears score & returns to countdown
  await postJson('/api/game', { action: 'reset_question', code, host })
  const stReset = await getJson(`/api/game?code=${code}`)
  const p1Reset = stReset.data.board.find(p => p.id === joined[0].id)
  assert(
    'reset_question',
    stReset.data.phase === 'countdown' && stReset.data.answered === 0 && p1Reset?.score === 0,
    `phase=${stReset.data.phase}, score=${p1Reset?.score}`
  )

  // 8. Kick marks removed player as kicked: true
  await postJson('/api/game', { action: 'kick', code, host, playerId: joined[5].id })
  const stActive = await getJson(`/api/game?code=${code}&playerId=${joined[0].id}`)
  const stKicked = await getJson(`/api/game?code=${code}&playerId=${joined[5].id}`)
  assert(
    'kick flag',
    stActive.data.kicked === false && stKicked.data.kicked === true,
    `active=${stActive.data.kicked}, kicked=${stKicked.data.kicked}`
  )

  // 9. Play again keeps remaining players & tracks usedKeys
  const pa = await postJson('/api/game', { action: 'play_again', code, host })
  const stAfterPa = await getJson(`/api/game?code=${code}`)
  assert(
    'play_again keeps players & excludes usedKeys',
    pa.ok &&
      pa.data.usedKeysCount >= 1 &&
      stAfterPa.data.phase === 'lobby' &&
      stAfterPa.data.board.length === 5,
    `players=${stAfterPa.data.board.length}, usedKeysCount=${pa.data.usedKeysCount}`
  )

  console.log(`\nSummary: ${passed} passed, ${failed} failed`)
  if (failed > 0) process.exit(1)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
