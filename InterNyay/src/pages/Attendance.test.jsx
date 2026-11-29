import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const state = { isAssociate: false }
vi.mock('../context/AppContext', () => ({ useApp: () => ({ isAssociate: state.isAssociate, addToast: vi.fn(), currentUser: { id: 1 } }) }))
vi.mock('../utils/liveRefresh', () => ({ onLiveRefresh: () => () => {} }))
const today = new Date()
const d = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
const markDay = vi.fn(async ({ date, entries }) => entries.map((e, i) => ({ id: i + 1, associateId: e.associateId, date, status: e.status, note: e.note })))
vi.mock('../services/api', () => ({
  default: {
    auth: { associates: async () => [{ id: 2, name: 'Asha Rao' }, { id: 3, name: 'Vikram Singh' }] },
    attendance: {
      month: async () => [{ id: 9, associateId: 2, date: d, status: 'ABSENT', note: 'Sick' }],
      markDay: (...a) => markDay(...a),
    },
  },
}))

import Attendance from './Attendance'

describe('Attendance page', () => {
  it('lets the advocate mark and save a day', async () => {
    state.isAssociate = false
    render(<Attendance />)
    await screen.findByText('Vikram Singh', { selector: 'p' })
    expect(screen.getByText('1 of 2 marked')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Mark remaining present/ }))
    expect(screen.getByText('2 of 2 marked')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: 'Save attendance' })[0])
    await waitFor(() => expect(markDay).toHaveBeenCalled())
    const body = markDay.mock.calls[0][0]
    expect(body.date).toBe(d)
    expect(body.entries).toEqual([{ associateId: 3, status: 'PRESENT', note: '' }])
  })
  it('shows the associate their own month', async () => {
    state.isAssociate = true
    render(<Attendance />)
    await screen.findByText('Today ·', { exact: false })
    expect(screen.getByText('Absent', { selector: '.attendance-today__status' })).toBeTruthy()
    expect(screen.getAllByText('Sick').length).toBeGreaterThan(0)
  })
})
