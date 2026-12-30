import { describe, expect, it } from 'vitest'
import { swapOurSide, toFormParty } from './caseParties'

const subTypeFor = own => own || 'auto'
const apply = s => swapOurSide(s.form, s.clients, s.clientSubTypes, subTypeFor)
const start = {
  form: {
    opponents: [toFormParty({ name: 'State' })],
    nonClients: [toFormParty({ name: 'XXXX-2', subType: 'auto' })],
    markedParties: { 7: { name: 'XXXX', fromSide: 'x' } },
    clientCaseNames: {},
  },
  clients: [{ id: 7, name: 'Saved Name' }],
  clientSubTypes: { 7: 'Accused No. 1' },
}

describe('swapOurSide', () => {
  it('keeps the saved client on the same side under the saved name', () => {
    const next = apply(start)
    expect(next.form.opponents.map(p => p.name)).toEqual(['Saved Name', 'XXXX-2'])
    expect(next.form.nonClients.map(p => p.name)).toEqual(['State'])
    expect(next.clients).toEqual([])
  })

  it('gives the client back when switching back', () => {
    const next = apply(apply(start))
    expect(next.clients).toEqual(start.clients)
    expect(next.clientSubTypes).toEqual(start.clientSubTypes)
    expect(next.form.markedParties).toEqual(start.form.markedParties)
    expect(next.form.opponents.map(p => p.name)).toEqual(['State'])
    expect(next.form.nonClients.map(p => p.name)).toEqual(['XXXX-2'])
  })
})
