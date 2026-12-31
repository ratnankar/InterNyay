let partyCounter = 1

const newPartyKey = () => `party-${partyCounter++}`

export function toFormParty(p) {
  return {
    key:        newPartyKey(),
    name:       p?.name       || '',
    fatherName: p?.fatherName || '',
    address:    p?.address    || '',
    phone:      p?.phone      || '',
    ...(p?.subType != null ? { subType: p.subType } : {}),
  }
}

export function toRequestParty(p) {
  return {
    name:       (p.name       || '').trim(),
    fatherName: (p.fatherName || '').trim(),
    address:    (p.address    || '').trim(),
    phone:      (p.phone      || '').trim(),
    ...(p.subType != null ? { subType: p.subType || '' } : {}),
  }
}

export const opponentsOf = c => (Array.isArray(c?.opponents) ? c.opponents : [])

export const nonClientsOf = c => (Array.isArray(c?.nonClients) ? c.nonClients : [])

export function partyText(p) {
  return [
    p.name,
    p.fatherName && `Father: ${p.fatherName}`,
    p.phone,
    p.address,
  ].filter(Boolean).join(' · ')
}

export function partySubText(p) {
  return [
    (p.fatherName || '').trim() && `Father: ${p.fatherName.trim()}`,
    (p.phone || '').trim(),
  ].filter(Boolean).join(' · ')
}

export function swapOurSide(form, clients, clientSubTypes, subTypeFor) {
  const leaving = clients.map(client => {
    const marked = form.markedParties?.[client.id]
    const caseName = form.clientCaseNames?.[client.id]
    return {
      ...toFormParty({ ...marked, name: caseName || client.name, subType: null }),
      asClient: { client, caseName, marked, subType: clientSubTypes[client.id] || '' },
    }
  })
  const returning = form.opponents.filter(o => o.asClient)
  const clientCaseNames = {}
  const markedParties = {}
  returning.forEach(({ name, asClient: { client, caseName, marked } }) => {
    if (caseName || name !== client.name) clientCaseNames[client.id] = name
    if (marked) markedParties[client.id] = marked
  })

  return {
    form: {
      clientCaseNames,
      markedParties,
      opponents: [...leaving, ...form.nonClients.map(({ subType, ...p }) => ({ ...p, ownSubType: subType }))],
      nonClients: form.opponents.filter(o => !o.asClient)
        .map(({ ownSubType, ...p }) => ({ ...p, subType: subTypeFor(ownSubType) })),
    },
    clients: returning.map(o => o.asClient.client),
    clientSubTypes: Object.fromEntries(returning.map(({ asClient: { client, subType } }) => [client.id, subTypeFor(subType)])),
    leftNames: leaving.map(o => o.name),
  }
}
