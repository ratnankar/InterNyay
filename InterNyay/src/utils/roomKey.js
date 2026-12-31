export const KEY_SEP = '\u0001'

export const roomKey = (building, floor, courtNo) => [building || '', floor || '', courtNo || ''].join(KEY_SEP)
