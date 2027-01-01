import { useState, useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { caseTypeLabel } from '../utils/caseClassification'
import { documentTitle, documentTypeLabel, isEvidenceDocument, isOrderDocument, isMiscDocument, evidenceOwnerOf, evidenceTitle } from '../utils/documentUtils'
import useOpenGrow from '../hooks/useOpenGrow'
import MiscDocsSection from '../components/misc/MiscDocsSection'
import Dropdown from '../components/common/Dropdown'

import Icon from '../components/common/Icon'
import DocInfoButton from '../components/common/DocInfoButton'
import useSeeMore from '../hooks/useSeeMore'
import usePersistedState from '../hooks/usePersistedState'
import SeeMore from '../components/common/SeeMore'
import { confirmDialog } from '../utils/confirmDialog'
import ModalPortal from '../components/common/ModalPortal'
import useSessionState from '../hooks/useSessionState'
import SearchInput from '../components/common/SearchInput'
import Chevron from '../components/common/Chevron'
import { formatDay } from '../utils/dateUtils'
import { DocGroups, Loading } from '../components/common/Skeletons'
const DOC_ICONS = {
  pdf: 'pdf',
  docx: 'word',
  doc: 'word',
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  webp: 'image',
  xlsx: 'sheet',
  xls: 'sheet',
  csv: 'sheet',
  default: 'file'
}

const getIcon = name => {
  if (!name) return DOC_ICONS.default

  const ext = name.includes('.')
    ? name.split('.').pop().toLowerCase()
    : ''

  return DOC_ICONS[ext] || DOC_ICONS.default
}

const SOURCES = ['Case Documents', 'Client Documents', 'Advocate Documents']

function EvidenceRow({ doc, onView, onDownload, onDelete }) {
  return (
    <div className="doc-row doc-row--evidence">
      <div className="doc-row__icon"><Icon name="film" /></div>

      <div className="doc-row__body">
        <p className="doc-row__name">{evidenceTitle(doc)}<DocInfoButton doc={doc} /></p>
        <p className="doc-row__meta">
          {doc.size}
          {' • '}
          <span className="u-nowrap">{doc.date ? `Uploaded ${formatDay(doc.date)}` : 'Upload date unknown'}</span>
        </p>
      </div>

      <div className="doc-row__actions" data-no-compact>
        <button type="button" className="btn-outline" onClick={onView} title="Open in this tab"><Icon name="eye" /> Open</button>
        <button type="button" className="btn-outline" onClick={onDownload}><Icon name="download" /> Download</button>
        <button type="button" className="btn-outline btn-outline--danger" onClick={onDelete}><Icon name="trash" /> Delete</button>
      </div>
    </div>
  )
}

function UploadMenuButton({ menuKey, openKey, setOpenKey, onDocument, onEvidence }) {
  const isOpen = openKey === menuKey

  return (
    <div className="upload-menu">
      <button type="button"
        className="btn-outline upload-menu__btn"
        onClick={() => setOpenKey(isOpen ? null : menuKey)}
      >
        + Upload
      </button>

      {isOpen && (
        <>
          <div className="upload-menu__backdrop" onClick={() => setOpenKey(null)} />

          <div className="upload-menu__list">
            <button type="button"
              className="upload-menu__item"
              onClick={() => { setOpenKey(null); onDocument() }}
            >
              <Icon name="file" /> Upload Document
            </button>
            <button type="button"
              className="upload-menu__item"
              onClick={() => { setOpenKey(null); onEvidence() }}
            >
              <Icon name="film" /> Upload Evidence
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function EvidenceSection({ items, onView, onDownload, onDelete, onUpload }) {
  const [isOpen, setIsOpen] = useState(false)
  const cardRef = useOpenGrow(isOpen)
  if (items.length === 0) {
    return (
      <div className="doc-evidence-empty">
        <Icon name="film" />
        <span className="doc-evidence-empty__text">No evidence added</span>
        <button type="button" className="btn-outline btn-outline--sm" onClick={onUpload}>+ Upload evidence</button>
      </div>
    )
  }

  return (
    <div ref={cardRef} className={`exp-card exp-card--evidence${isOpen ? ' exp-card--open' : ''}`}>
      <button type="button" className="exp-card__head" onClick={() => setIsOpen(open => !open)}>
        <div className="exp-card__avatar"><Icon name="film" /></div>
        <div className="exp-card__titles">
          <p className="exp-card__primary">Evidence</p>
          <p className="exp-card__secondary">
            {items.length} item{items.length !== 1 ? 's' : ''}
          </p>
        </div>
        <span className="exp-card__arrow"><Chevron open={isOpen} /></span>
      </button>

      {isOpen && (
        <div className="exp-card__body">
          {items.map(doc => (
            <EvidenceRow
              key={doc.id}
              doc={doc}
              onView={() => onView(doc)}
              onDownload={() => onDownload(doc)}
              onDelete={() => onDelete(doc)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function ClientDocGroup({
  clientId,
  clientName,
  docs,
  evidenceItems,
  isOpen,
  onToggle,
  openUploadMenu,
  setOpenUploadMenu,
  setUploadDocClientId,
  setEvidenceCategory,
  setEvidenceTargetId,
  setShowUploadEvidence,
  handleViewDocument,
  handleDownloadDocument,
  handleDeleteClientDocument,
  handleDeleteEvidence,
}) {
  const cardRef = useOpenGrow(isOpen)
  const uploadEvidence = () => {
    setEvidenceCategory('Client')
    setEvidenceTargetId(Number(clientId))
    setShowUploadEvidence(true)
  }

  return (
    <div ref={cardRef} className="card doc-group">
      <div
        className="doc-group__header doc-group__header--toggle"
        onClick={onToggle}
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() }
        }}
      >
        <div>
          <p className="doc-group__case-name">{clientName}</p>
          <p className="doc-group__meta">
            General-purpose client documents
          </p>
        </div>

        <div className="doc-group__actions">
          <span className="doc-group__file-count">
            {docs.length} file{docs.length !== 1 ? 's' : ''}
          </span>

          <span onClick={e => e.stopPropagation()}>
            <UploadMenuButton
              menuKey={`client-${clientId}`}
              openKey={openUploadMenu}
              setOpenKey={setOpenUploadMenu}
              onDocument={() => setUploadDocClientId(Number(clientId))}
              onEvidence={uploadEvidence}
            />
          </span>

          <span className="doc-group__arrow"><Chevron open={isOpen} /></span>
        </div>
      </div>

      {isOpen && (
        <>
          {docs.map(doc => (
            <div key={doc.id} className="doc-row">
              <div className="doc-row__icon"><Icon name={getIcon(doc.fileName || doc.name)} /></div>

              <div className="doc-row__body">
                <p className="doc-row__name">{documentTitle(doc)}<DocInfoButton doc={doc} /></p>
                <p className="doc-row__meta">
                  {documentTypeLabel(doc) && `${documentTypeLabel(doc)} • `}
                  {doc.size}
                  {' • '}
                  <span className="u-nowrap">{doc.date ? `Uploaded ${formatDay(doc.date)}` : 'Upload date unknown'}</span>
                </p>
              </div>

              <div className="doc-row__actions" data-no-compact>
                <button type="button"
                  className="btn-outline"
                  onClick={() => handleViewDocument(doc)}
                  title="Open in this tab"
                >
                  <Icon name="eye" /> Open
                </button>
                <button type="button"
                  className="btn-outline"
                  onClick={() => handleDownloadDocument(doc)}
                >
                  <Icon name="download" /> Download
                </button>
                <button
                  className="btn-outline btn-outline--danger"
                  onClick={async () => {
                    if (await confirmDialog(`Delete document "${doc.name}"?`)) {
                      handleDeleteClientDocument(doc.clientId, doc.id)
                    }
                  }}
                >
                  <Icon name="trash" /> Delete
                </button>
              </div>
            </div>
          ))}

          {docs.length === 0 && (
            <p className="doc-group__evidence-empty">
              <Icon name="inbox" /> No documents uploaded yet. Click "+ Upload" above to add one.
            </p>
          )}

          <EvidenceSection
            items={evidenceItems}
            onView={handleViewDocument}
            onDownload={handleDownloadDocument}
            onDelete={handleDeleteEvidence}
            onUpload={uploadEvidence}
          />
        </>
      )}
    </div>
  )
}

function DocRow({ doc, onView, onDownload, onDelete }) {
  return (
    <div className="doc-row">
      <div className="doc-row__icon"><Icon name={getIcon(doc.fileName || doc.name)} /></div>

      <div className="doc-row__body">
        <p className="doc-row__name">{documentTitle(doc)}<DocInfoButton doc={doc} /></p>
        <p className="doc-row__meta">
          {documentTypeLabel(doc) && `${documentTypeLabel(doc)} • `}
          {doc.size}
          {' • '}
          <span className="u-nowrap">{doc.date ? `Uploaded ${formatDay(doc.date)}` : 'Upload date unknown'}</span>
        </p>
      </div>

      <div className="doc-row__actions" data-no-compact>
        <button type="button" className="btn-outline" onClick={onView} title="Open in this tab"><Icon name="eye" /> Open</button>
        <button type="button" className="btn-outline" onClick={onDownload}><Icon name="download" /> Download</button>
        <button type="button" className="btn-outline btn-outline--danger" onClick={onDelete}><Icon name="trash" /> Delete</button>
      </div>
    </div>
  )
}

function CaseDocGroup({
  caseId,
  group,
  evidenceItems,
  isOpen,
  onToggle,
  openUploadMenu,
  setOpenUploadMenu,
  setUploadDocCaseId,
  setEvidenceCategory,
  setEvidenceTargetId,
  setShowUploadEvidence,
  handleViewDocument,
  handleDownloadDocument,
  handleDeleteDocument,
  handleDeleteEvidence,
}) {
  const caseDocs = group.docs.filter(d => !isMiscDocument(d))
  const miscDocs = group.docs.filter(isMiscDocument)

  const renderRow = doc => (
    <DocRow
      key={doc.id}
      doc={doc}
      onView={() => handleViewDocument(doc)}
      onDownload={() => handleDownloadDocument(doc)}
      onDelete={async () => {
        if (await confirmDialog(`Delete document "${doc.name}"?`)) {
          handleDeleteDocument(doc.caseId, doc.id)
        }
      }}
    />
  )

  const cardRef = useOpenGrow(isOpen)
  const uploadEvidence = () => {
    setEvidenceCategory('Case')
    setEvidenceTargetId(Number(caseId))
    setShowUploadEvidence(true)
  }

  return (
    <div ref={cardRef} className="card doc-group">
      <div
        className="doc-group__header doc-group__header--toggle"
        onClick={onToggle}
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() }
        }}
      >
        <div>
          <p className="doc-group__case-name">{group.caseName}</p>

          <p className="doc-group__meta">
            {group.caseNo}
            {' • '}
            {group.client}

            {group.caseType && <span className="doc-group__tag">{group.caseType}</span>}

          </p>
        </div>

        <div className="doc-group__actions">
          <span className="doc-group__file-count">
            {group.docs.length} file{group.docs.length !== 1 ? 's' : ''}
          </span>

          <span onClick={e => e.stopPropagation()}>
            <UploadMenuButton
              menuKey={`case-${caseId}`}
              openKey={openUploadMenu}
              setOpenKey={setOpenUploadMenu}
              onDocument={() => setUploadDocCaseId(Number(caseId))}
              onEvidence={uploadEvidence}
            />
          </span>

          <span className="doc-group__arrow"><Chevron open={isOpen} /></span>
        </div>
      </div>

      {isOpen && (
        <>
          {caseDocs.map(renderRow)}

          {group.docs.length === 0 && (
            <p className="doc-group__evidence-empty">
              <Icon name="inbox" /> No documents uploaded yet. Click "+ Upload" above to add one.
            </p>
          )}

          <MiscDocsSection docs={miscDocs} renderRow={renderRow} nested flush />

          <EvidenceSection
            items={evidenceItems}
            onView={handleViewDocument}
            onDownload={handleDownloadDocument}
            onDelete={handleDeleteEvidence}
            onUpload={uploadEvidence}
          />
        </>
      )}
    </div>
  )
}

export default function Documents() {
  const {
    cases = [],
    clients = [],
    advocateDocs = [],
    setUploadDocCaseId,
    setUploadDocClientId,
    setUploadDocAdvocate,
    setShowUploadEvidence,
    setEvidenceCategory,
    setEvidenceTargetId,
    handleDeleteDocument,
    handleDeleteClientDocument,
    handleDeleteAdvocateDoc,
    handleDownloadDocument,
    handleViewDocument,
    dataLoaded,
  } = useApp()

  const [source, setSource] = usePersistedState('documents_source', 'Case Documents', SOURCES)

  const [searchQuery, setSearchQuery] = useSessionState('documents_search', '')
  const [sortBy, setSortBy] = usePersistedState('documents_sort', 'date', ['date', 'oldest', 'name'])

  const [clientSearch, setClientSearch] = useSessionState('documents_client_search', '')
  const [clientSortBy, setClientSortBy] = usePersistedState('client_documents_sort', 'date', ['date', 'oldest', 'name'])

  const [advocateSearch, setAdvocateSearch] = useSessionState('documents_advocate_search', '')

  const [showUploadSearch, setShowUploadSearch] = useState(false)
  const [uploadSearch, setUploadSearch] = useState('')

  const [openUploadMenu, setOpenUploadMenu] = useState(null)

  const [openCaseCards, setOpenCaseCards] = useSessionState('documents_open_cases', {})
  const [openClientCards, setOpenClientCards] = useSessionState('documents_open_clients', {})

  const caseCardOpen = id => openCaseCards[id] ?? !!searchQuery.trim()
  const clientCardOpen = id => openClientCards[id] ?? !!clientSearch.trim()

  function toggleCaseCard(caseId) {
    const now = caseCardOpen(caseId)
    setOpenCaseCards(open => ({ ...open, [caseId]: !now }))
  }

  function toggleClientCard(clientId) {
    const now = clientCardOpen(clientId)
    setOpenClientCards(open => ({ ...open, [clientId]: !now }))
  }

  const uploadSearchResults = useMemo(() => {
    const q = uploadSearch.trim().toLowerCase()
    if (!q) return { caseMatches: [], clientMatches: [] }

    const caseMatches = source === 'Client Documents' ? [] : cases
      .filter(c => {
        const client = clients.find(cl => Number(cl.id) === Number(c.clientId))
        return (
          (c.title || '').toLowerCase().includes(q) ||
          (c.caseNo || '').toLowerCase().includes(q) ||
          (c.clientName || client?.name || '').toLowerCase().includes(q)
        )
      })
      .slice(0, 8)

    const clientMatches = source === 'Case Documents' ? [] : clients
      .filter(cl => (cl.name || '').toLowerCase().includes(q))
      .slice(0, 8)

    return { caseMatches, clientMatches }
  }, [uploadSearch, cases, clients, source])

  function closeUploadSearch() {
    setShowUploadSearch(false)
    setUploadSearch('')
  }

  function quickUploadForCase(caseId) {
    setUploadDocCaseId(caseId)
    setUploadSearch('')
  }

  function quickUploadForClient(clientId) {
    setUploadDocClientId(clientId)
    setUploadSearch('')
  }

  const allDocs = useMemo(() => {
    return cases.flatMap(c => {
      const documents = (Array.isArray(c.documents) ? c.documents : [])
        .filter(d => !isEvidenceDocument(d) && !isOrderDocument(d))

      return documents.map(d => {
        const client =
          clients.find(
            cl => Number(cl.id) === Number(c.clientId)
          )

        const name = d.name || 'Unnamed document'

        return {
          ...d,
          caseId: c.id,
          caseName: c.title || 'Unknown Case',
          caseNo: c.caseNo || '',
          caseType: caseTypeLabel(c),
          clientId: c.clientId,
          client:
            c.clientName ||
            client?.name ||
            'Unknown',
          docType: d.type || '',
          ext: name.includes('.')
            ? name.split('.').pop().toLowerCase()
            : '',
          size: d.size || d.fileSize || 'Unknown',
          date:
            d.date ||
            d.uploadedAt ||
            ''
        }
      })
    })
  }, [cases, clients])

  const filtered = useMemo(() => {
    let docs = allDocs

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()

      docs = docs.filter(d =>
        d.name.toLowerCase().includes(q) ||
        d.caseName.toLowerCase().includes(q) ||
        d.client.toLowerCase().includes(q) ||
        (d.caseNo || '').toLowerCase().includes(q)
      )
    }

    return [...docs].sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name)
      }

      if (sortBy === 'oldest') {
        return String(a.date).localeCompare(
          String(b.date)
        )
      }

      return String(b.date).localeCompare(
        String(a.date)
      )
    })
  }, [
    allDocs,
    searchQuery,
    sortBy
  ])

  const groupedByCase = useMemo(() => {
    const map = {}

    filtered.forEach(doc => {
      if (!map[doc.caseId]) {
        map[doc.caseId] = {
          caseName: doc.caseName,
          caseNo: doc.caseNo || '',
          client: doc.client,
          caseType: doc.caseType,
          docs: []
        }
      }

      map[doc.caseId].docs.push(doc)
    })

    return Object.entries(map)
  }, [filtered])

  const hasFilters = !!searchQuery

  function clearFilters() {
    setSearchQuery('')
  }

  const allClientDocs = useMemo(() => {
    return clients.flatMap(cl => {
      const documents = (Array.isArray(cl.documents) ? cl.documents : [])
        .filter(d => !isEvidenceDocument(d) && !isOrderDocument(d))

      return documents.map(d => {
        const name = d.name || 'Unnamed document'

        return {
          ...d,
          clientId: cl.id,
          clientName: cl.name || 'Unknown Client',
          docType: d.type || '',
          ext: name.includes('.')
            ? name.split('.').pop().toLowerCase()
            : '',
          size: d.size || d.fileSize || 'Unknown',
          date: d.date || d.uploadedAt || ''
        }
      })
    })
  }, [clients])

  const filteredClientDocs = useMemo(() => {
    let docs = allClientDocs

    if (clientSearch.trim()) {
      const q = clientSearch.toLowerCase()
      docs = docs.filter(d =>
        d.name.toLowerCase().includes(q) ||
        d.clientName.toLowerCase().includes(q)
      )
    }

    return [...docs].sort((a, b) => {
      if (clientSortBy === 'name') {
        return a.name.localeCompare(b.name)
      }

      if (clientSortBy === 'oldest') {
        return String(a.date).localeCompare(String(b.date))
      }

      return String(b.date).localeCompare(String(a.date))
    })
  }, [allClientDocs, clientSearch, clientSortBy])

  const groupedByClient = useMemo(() => {
    const map = {}

    filteredClientDocs.forEach(doc => {
      if (!map[doc.clientId]) {
        map[doc.clientId] = {
          clientName: doc.clientName,
          docs: []
        }
      }
      map[doc.clientId].docs.push(doc)
    })

    return Object.entries(map)
  }, [filteredClientDocs])

  const normalizedAdvocateDocs = useMemo(() => {
    return advocateDocs
      .filter(d => !isEvidenceDocument(d) && !isOrderDocument(d))
      .map(d => {
        const name = d.name || 'Unnamed document'
        return {
          ...d,
          ext: name.includes('.') ? name.split('.').pop().toLowerCase() : '',
          size: d.size || d.fileSize || 'Unknown',
          date: d.date || d.uploadedAt || ''
        }
      })
  }, [advocateDocs])

  const filteredAdvocateDocs = useMemo(() => {
    let docs = normalizedAdvocateDocs
    if (advocateSearch.trim()) {
      const q = advocateSearch.trim().toLowerCase()
      docs = docs.filter(d =>
        (d.name || '').toLowerCase().includes(q) ||
        (d.type || '').toLowerCase().includes(q)
      )
    }
    return [...docs].sort((a, b) => String(b.date).localeCompare(String(a.date)))
  }, [normalizedAdvocateDocs, advocateSearch])

  const allEvidence = useMemo(() => {
    const fromCases = cases.flatMap(c => {
      const client = clients.find(cl => Number(cl.id) === Number(c.clientId))
      return (Array.isArray(c.documents) ? c.documents : [])
        .filter(isEvidenceDocument)
        .map(d => ({
          ...d,
          caseId: c.id,
          caseName: c.title || 'Unknown Case',
          caseNo: c.caseNo || '',
          clientId: c.clientId,
          client: c.clientName || client?.name || 'Unknown',
          size: d.size || d.fileSize || 'Unknown',
          date: d.date || d.uploadedAt || '',
          evidenceOf: evidenceOwnerOf(d),
          ownerLabel: c.title || 'Unknown Case',
        }))
    })

    const fromClients = clients.flatMap(cl =>
      (Array.isArray(cl.documents) ? cl.documents : [])
        .filter(isEvidenceDocument)
        .map(d => ({
          ...d,
          clientId: cl.id,
          clientName: cl.name || 'Unknown Client',
          size: d.size || d.fileSize || 'Unknown',
          date: d.date || d.uploadedAt || '',
          evidenceOf: evidenceOwnerOf(d),
          ownerLabel: cl.name || 'Unknown Client',
        }))
    )

    return [...fromCases, ...fromClients]
  }, [cases, clients])

  const evidenceByCaseId = useMemo(() => {
    const map = {}
    allEvidence
      .filter(d => d.evidenceOf === 'Case' && d.caseId != null)
      .forEach(d => {
        const key = String(d.caseId)
        if (!map[key]) map[key] = []
        map[key].push(d)
      })
    Object.values(map).forEach(list => list.sort((a, b) => String(b.date).localeCompare(String(a.date))))
    return map
  }, [allEvidence])

  const evidenceByClientId = useMemo(() => {
    const map = {}
    allEvidence
      .filter(d => d.evidenceOf === 'Client' && d.clientId != null)
      .forEach(d => {
        const key = String(d.clientId)
        if (!map[key]) map[key] = []
        map[key].push(d)
      })
    Object.values(map).forEach(list => list.sort((a, b) => String(b.date).localeCompare(String(a.date))))
    return map
  }, [allEvidence])

  const caseGroups = useMemo(() => {
    const groups = [...groupedByCase]
    if (searchQuery.trim()) return groups

    const listed = new Set(groups.map(([id]) => String(id)))
    cases.forEach(c => {
      const key = String(c.id)
      if (listed.has(key)) return
      const client = clients.find(cl => Number(cl.id) === Number(c.clientId))
      groups.push([key, {
        caseName: c.title || 'Unknown Case',
        caseNo: c.caseNo || '',
        client: c.clientName || client?.name || 'Unknown',
        caseType: caseTypeLabel(c),
        docs: [],
      }])
    })
    return groups
  }, [groupedByCase, cases, clients, evidenceByCaseId, searchQuery])

  const clientGroups = useMemo(() => {
    const groups = [...groupedByClient]
    if (clientSearch.trim()) return groups

    const listed = new Set(groups.map(([id]) => String(id)))
    clients.forEach(cl => {
      const key = String(cl.id)
      if (listed.has(key) || !evidenceByClientId[key]?.length) return
      groups.push([key, { clientName: cl.name || 'Unknown Client', docs: [] }])
    })
    return groups
  }, [groupedByClient, clients, evidenceByClientId, clientSearch])

  async function handleDeleteEvidence(doc) {
    if (!await confirmDialog(`Delete evidence "${evidenceTitle(doc)}"?`)) return
    if (doc.caseId) handleDeleteDocument(doc.caseId, doc.id)
    else if (doc.clientId) handleDeleteClientDocument(doc.clientId, doc.id)
  }

  const docGroupsStep = 12
  const docRowsStep = 25
  const {
    visible: visibleCaseGroups,
    remaining: caseGroupsRemaining,
    showMore: showMoreCaseGroups,
  } = useSeeMore(caseGroups, `${searchQuery}|${sortBy}`, docGroupsStep)
  const {
    visible: visibleClientGroups,
    remaining: clientGroupsRemaining,
    showMore: showMoreClientGroups,
  } = useSeeMore(clientGroups, `${clientSearch}|${clientSortBy}`, docGroupsStep)
  const {
    visible: visibleAdvocateDocs,
    remaining: advocateDocsRemaining,
    showMore: showMoreAdvocateDocs,
  } = useSeeMore(filteredAdvocateDocs, advocateSearch, docRowsStep)

  return (
    <div>
      <div className="page-header documents__header">
        <div>
          <h1 className="page-title">Documents</h1>

          <p className="documents__count">
            {source === 'Case Documents' && 'Find, preview and manage every document filed against your cases'}
            {source === 'Client Documents' && 'Keep your clients’ IDs, agreements and papers organised in one place'}
            {source === 'Advocate Documents' && 'Your own certificates, templates and professional papers, always at hand'}
          </p>
        </div>

        <div className="documents__header-actions">
          <button type="button"
            className="btn-gold"
            onClick={() => {
              if (source === 'Advocate Documents') setUploadDocAdvocate(true)
              else setShowUploadSearch(true)
            }}
            title="Upload court documents, agreements, affidavits, etc."
          >
            + Upload Document
          </button>

          {source !== 'Advocate Documents' && (
          <button type="button"
            className="btn-outline btn-gold-secondary"
            onClick={() => {
              if (source === 'Case Documents') setEvidenceCategory('Case')
              else setEvidenceCategory('Client')
              setShowUploadEvidence(true)
            }}
            title="Upload any file as evidence for the selected case or client source"
          >
            + Upload Evidence
          </button>
          )}
        </div>
      </div>

      {showUploadSearch && (
        <ModalPortal>
          <div className="overlay" onClick={closeUploadSearch}>
            <div className="modal modal--sm" onClick={e => e.stopPropagation()}>
              <div className="modal__header">
                <h2 className="modal__title">Upload Document</h2>
                <button type="button" aria-label="Close" title="Close" className="btn-icon" onClick={closeUploadSearch}><Icon name="close" /></button>
              </div>

              <p className="fee-hearing-empty u-mb-12">
                Search for the {source === 'Case Documents' ? 'case' : 'client'} you want to upload a document for.
              </p>

              <SearchInput autoFocus placeholder={`Search a ${source === 'Case Documents' ? 'case' : 'client'}…`} value={uploadSearch} onChange={setUploadSearch} />

              {uploadSearch.trim() && (
                uploadSearchResults.caseMatches.length === 0 && uploadSearchResults.clientMatches.length === 0 ? (
                  <p className="upload-search__empty">
                    No {source === 'Case Documents' ? 'case' : 'client'} matches "{uploadSearch}".
                  </p>
                ) : (
                  <div className="upload-search__results">
                    {uploadSearchResults.clientMatches.map(cl => (
                      <button
                        key={`client-${cl.id}`}
                        className="upload-search__row"
                        onClick={() => {
                          quickUploadForClient(cl.id)
                          setShowUploadSearch(false)
                        }}
                      >
                        <span className="upload-search__icon"><Icon name="user" /></span>
                        <span className="upload-search__body">
                          <span className="upload-search__name">{cl.name}</span>
                          <span className="upload-search__meta">Client</span>
                        </span>
                        <span className="upload-search__action">+ Upload</span>
                      </button>
                    ))}

                    {uploadSearchResults.caseMatches.map(c => {
                      const client = clients.find(cl => Number(cl.id) === Number(c.clientId))
                      return (
                        <button
                          key={`case-${c.id}`}
                          className="upload-search__row"
                          onClick={() => {
                            quickUploadForCase(c.id)
                            setShowUploadSearch(false)
                          }}
                        >
                          <span className="upload-search__icon"><Icon name="folder" /></span>
                          <span className="upload-search__body">
                            <span className="upload-search__name">{c.title}</span>
                            <span className="upload-search__meta">
                              {c.caseNo ? `${c.caseNo} • ` : ''}{c.clientName || client?.name || 'Case'}
                            </span>
                          </span>
                          <span className="upload-search__action">+ Upload</span>
                        </button>
                      )
                    })}
                  </div>
                )
              )}

              <div className="form-actions">
                <button type="button" className="btn-outline" onClick={closeUploadSearch}>Close</button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      <div className="case-filters">
        {SOURCES.map(s => (
          <button aria-pressed={!!(source === s)}
            key={s}
            className={`case-filter-btn${source === s ? ' case-filter-btn--active' : ''}`}
            onClick={() => setSource(s)}
          >
            {s}
          </button>
        ))}
      </div>

      {source === 'Case Documents' && (
        <>
          <div className="card doc-filter-bar">
            <div className="doc-filter-row">
              <SearchInput placeholder="Search by file name, case, client, or case number…" value={searchQuery} onChange={setSearchQuery} />

              <div className="doc-filter-group doc-filter-group--right">
                <label className="doc-filter-label">
                  Sort:
                </label>

                <Dropdown
                  className="form-input doc-filter-select"
                  searchable={false}
                  value={sortBy}
                  onChange={e =>
                    setSortBy(e.target.value)
                  }
                >
                  <option value="date">
                    Newest First
                  </option>

                  <option value="oldest">
                    Oldest First
                  </option>

                  <option value="name">
                    Name A–Z
                  </option>
                </Dropdown>
              </div>

              {hasFilters && (
                <button type="button"
                  className="btn-outline"
                  onClick={clearFilters}
                >
                  Clear All
                </button>
              )}
            </div>
          </div>

          {caseGroups.length === 0 && !dataLoaded && <Loading label="Loading documents"><div className="doc-groups"><DocGroups /></div></Loading>}
          {caseGroups.length === 0 && dataLoaded && (
            <div className="empty-state">
              <div className="empty-state__icon">
                <Icon name="inbox" duotone />
              </div>

              <p className="empty-state__title">
                {allDocs.length === 0
                  ? 'No documents uploaded yet'
                  : 'No documents match your search'}
              </p>

              <p className="empty-state__desc">
                {allDocs.length === 0
                  ? 'Open a case and upload documents to get started.'
                  : 'Try adjusting your filters.'}
              </p>
              {allDocs.length > 0 && searchQuery && <button type="button" className="btn-outline btn-outline--sm" onClick={() => setSearchQuery('')}>Clear search</button>}
            </div>
          )}

          {caseGroups.length > 0 && (
              <div className="doc-groups">
                {visibleCaseGroups.map(([caseId, group]) => (
                  <CaseDocGroup
                    key={caseId}
                    caseId={caseId}
                    group={group}
                    evidenceItems={evidenceByCaseId[String(caseId)] || []}
                    isOpen={caseCardOpen(caseId)}
                    onToggle={() => toggleCaseCard(caseId)}
                    openUploadMenu={openUploadMenu}
                    setOpenUploadMenu={setOpenUploadMenu}
                    setUploadDocCaseId={setUploadDocCaseId}
                    setEvidenceCategory={setEvidenceCategory}
                    setEvidenceTargetId={setEvidenceTargetId}
                    setShowUploadEvidence={setShowUploadEvidence}
                    handleViewDocument={handleViewDocument}
                    handleDownloadDocument={handleDownloadDocument}
                    handleDeleteDocument={handleDeleteDocument}
                    handleDeleteEvidence={handleDeleteEvidence}
                  />
                ))}
                <SeeMore remaining={caseGroupsRemaining} onClick={showMoreCaseGroups} />
              </div>
            )}
        </>
      )}

      {source === 'Client Documents' && (
        <>
          <div className="card doc-filter-bar">
            <div className="doc-filter-row">
              <SearchInput placeholder="Search by file name or client…" value={clientSearch} onChange={setClientSearch} />

              <div className="doc-filter-group doc-filter-group--right">
                <label className="doc-filter-label">
                  Sort:
                </label>

                <Dropdown
                  className="form-input doc-filter-select"
                  searchable={false}
                  value={clientSortBy}
                  onChange={e =>
                    setClientSortBy(e.target.value)
                  }
                >
                  <option value="date">
                    Newest First
                  </option>

                  <option value="oldest">
                    Oldest First
                  </option>

                  <option value="name">
                    Name A–Z
                  </option>
                </Dropdown>
              </div>

              {clientSearch && (
                <button type="button"
                  className="btn-outline"
                  onClick={() => {
                    setClientSearch('')
                  }}
                >
                  Clear All
                </button>
              )}
            </div>
          </div>

          {clientGroups.length === 0 && !dataLoaded && <Loading label="Loading documents"><div className="doc-groups"><DocGroups /></div></Loading>}
          {clientGroups.length === 0 && dataLoaded && (
            <div className="empty-state">
              <div className="empty-state__icon"><Icon name="inbox" duotone /></div>
              <p className="empty-state__title">
                {allClientDocs.length === 0
                  ? 'No client documents uploaded yet'
                  : 'No documents match your search'}
              </p>
              <p className="empty-state__desc">
                {allClientDocs.length === 0
                  ? 'Open a client and upload a general-purpose document to get started.'
                  : 'Try adjusting your filters.'}
              </p>
              {allClientDocs.length > 0 && clientSearch && <button type="button" className="btn-outline btn-outline--sm" onClick={() => setClientSearch('')}>Clear search</button>}
            </div>
          )}

          {clientGroups.length > 0 && (
            <div className="doc-groups">
              {visibleClientGroups.map(([clientId, group]) => (
                <ClientDocGroup
                  key={clientId}
                  clientId={clientId}
                  clientName={group.clientName}
                  docs={group.docs}
                  evidenceItems={evidenceByClientId[String(clientId)] || []}
                  isOpen={clientCardOpen(clientId)}
                  onToggle={() => toggleClientCard(clientId)}
                  openUploadMenu={openUploadMenu}
                  setOpenUploadMenu={setOpenUploadMenu}
                  setUploadDocClientId={setUploadDocClientId}
                  setEvidenceCategory={setEvidenceCategory}
                  setEvidenceTargetId={setEvidenceTargetId}
                  setShowUploadEvidence={setShowUploadEvidence}
                  handleViewDocument={handleViewDocument}
                  handleDownloadDocument={handleDownloadDocument}
                  handleDeleteClientDocument={handleDeleteClientDocument}
                  handleDeleteEvidence={handleDeleteEvidence}
                />
              ))}
              <SeeMore remaining={clientGroupsRemaining} onClick={showMoreClientGroups} />
            </div>
          )}
        </>
      )}

      {source === 'Advocate Documents' && (
        <>
          <div className="card doc-filter-bar">
            <SearchInput placeholder="Search by file name or type…" value={advocateSearch} onChange={setAdvocateSearch} />
          </div>

          {filteredAdvocateDocs.length === 0 && !dataLoaded && <Loading label="Loading documents"><div className="doc-groups"><DocGroups /></div></Loading>}
          {filteredAdvocateDocs.length === 0 && dataLoaded && (
            <div className="empty-state">
              <div className="empty-state__icon"><Icon name="inbox" duotone /></div>
              <p className="empty-state__title">
                {normalizedAdvocateDocs.length === 0
                  ? 'No advocate documents uploaded yet'
                  : 'No documents match your search'}
              </p>
              <p className="empty-state__desc">
                {normalizedAdvocateDocs.length === 0
                  ? 'Upload a personal document — not linked to any case or client — to get started.'
                  : 'Try adjusting your search.'}
              </p>
              {normalizedAdvocateDocs.length > 0 && advocateSearch && <button type="button" className="btn-outline btn-outline--sm" onClick={() => setAdvocateSearch('')}>Clear search</button>}
            </div>
          )}

          {filteredAdvocateDocs.length > 0 && (
            <div className="card doc-group">
              <div className="doc-group__header">
                <div>
                  <p className="doc-group__case-name">Your Documents</p>
                  <p className="doc-group__meta">Not linked to any case or client</p>
                </div>

                <div className="doc-group__actions">
                  <span className="doc-group__file-count">
                    {filteredAdvocateDocs.length} file{filteredAdvocateDocs.length !== 1 ? 's' : ''}
                  </span>
                  <button type="button" className="btn-outline" onClick={() => setUploadDocAdvocate(true)}>
                    + Upload
                  </button>
                </div>
              </div>

              {visibleAdvocateDocs.map(doc => (
                <div key={doc.id} className="doc-row">
                  <div className="doc-row__icon"><Icon name={getIcon(doc.fileName || doc.name)} /></div>

                  <div className="doc-row__body">
                    <p className="doc-row__name">{documentTitle(doc)}<DocInfoButton doc={doc} /></p>
                    <p className="doc-row__meta">
                      {doc.size}
                      {' • '}
                      <span className="u-nowrap">{doc.date ? `Uploaded ${formatDay(doc.date)}` : 'Upload date unknown'}</span>
                    </p>
                  </div>

                  <div className="doc-row__actions" data-no-compact>
                    <button type="button" className="btn-outline" onClick={() => handleViewDocument(doc)} title="Open in this tab">
                      <Icon name="eye" /> Open
                    </button>
                    <button type="button" className="btn-outline" onClick={() => handleDownloadDocument(doc)}>
                      <Icon name="download" /> Download
                    </button>
                    <button
                      className="btn-outline btn-outline--danger"
                      onClick={async () => {
                        if (await confirmDialog(`Delete document "${doc.name}"?`)) {
                          handleDeleteAdvocateDoc(doc.id)
                        }
                      }}
                    >
                      <Icon name="trash" /> Delete
                    </button>
                  </div>
                </div>
              ))}
              <SeeMore remaining={advocateDocsRemaining} onClick={showMoreAdvocateDocs} />
            </div>
          )}

        </>
      )}
    </div>
  )
}