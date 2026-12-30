// Opposite parties and non-client parties of a case.
// In the case form a party is { key, name, fatherName, address, phone } (non-clients also have subType).
// The key only tells list items apart while the form is open; it is never sent to the server.

let partyCounter = 1

// A new key for a party that was just added in the form
const newPartyKey = () => `party-${partyCounter++}`

// Party from the server (or typed in the popup) in the shape the form uses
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

// Party in the shape the server expects: trimmed, no key
export function toRequestParty(p) {
  return {
    name:       (p.name       || '').trim(),
    fatherName: (p.fatherName || '').trim(),
    address:    (p.address    || '').trim(),
    phone:      (p.phone      || '').trim(),
    ...(p.subType != null ? { subType: p.subType || '' } : {}),
  }
}

// Opposite parties of a saved case
export const opponentsOf = c => (Array.isArray(c?.opponents) ? c.opponents : [])

// Non-client parties of a saved case
export const nonClientsOf = c => (Array.isArray(c?.nonClients) ? c.nonClients : [])

// One line for a party: "Name · Father: X · phone · address"
export function partyText(p) {
  return [
    p.name,
    p.fatherName && `Father: ${p.fatherName}`,
    p.phone,
    p.address,
  ].filter(Boolean).join(' · ')
}

// Second line shown under a party's name in the form: father's name and phone
export function partySubText(p) {
  return [
    (p.fatherName || '').trim() && `Father: ${p.fatherName.trim()}`,
    (p.phone || '').trim(),
  ].filter(Boolean).join(' · ')
}

// Our side changes: everyone stays on their own side (Complainant or Accused) under the name already saved for them,
// only who counts as our client changes. Clients can only be on our side, so they stay listed as opposite parties,
// keeping what is needed to make them clients again (asClient, never sent to the server). subTypeFor gives the role
// on the new side, keeping one the advocate typed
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
