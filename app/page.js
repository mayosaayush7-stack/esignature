'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { PDFDocument, rgb } from 'pdf-lib'
import { useDropzone } from 'react-dropzone'
import { toast } from 'sonner'
import { v4 as uuidv4 } from 'uuid'
import 'react-pdf/dist/esm/Page/AnnotationLayer.css'
import 'react-pdf/dist/esm/Page/TextLayer.css'

// Set up PDF.js worker for v7.x
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import {
  FileText,
  Upload,
  PenTool,
  Type,
  Image as ImageIcon,
  Plus,
  Trash2,
  Download,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Undo2,
  Redo2,
  X,
  Check,
  Maximize,
  FileSignature,
  Files,
  Settings,
  Library,
  Move,
  RotateCw,
  Copy,
  Lock,
  Unlock
} from 'lucide-react'

// Signature font styles
const SIGNATURE_FONTS = [
  { id: 'dancing', name: 'Cursive Script', className: 'font-dancing', fontFamily: 'Dancing Script' },
  { id: 'great-vibes', name: 'Elegant', className: 'font-great-vibes', fontFamily: 'Great Vibes' },
  { id: 'allura', name: 'Flowing', className: 'font-allura', fontFamily: 'Allura' },
  { id: 'pacifico', name: 'Friendly', className: 'font-pacifico', fontFamily: 'Pacifico' },
  { id: 'shadows', name: 'Handwritten', className: 'font-shadows', fontFamily: 'Shadows Into Light' },
  { id: 'satisfy', name: 'Script', className: 'font-satisfy', fontFamily: 'Satisfy' },
  { id: 'sacramento', name: 'Classic', className: 'font-sacramento', fontFamily: 'Sacramento' },
]

// Main App Component
export default function App() {
  // App state
  const [view, setView] = useState('dashboard') // dashboard, editor
  const [sidebarItem, setSidebarItem] = useState('documents')
  
  // PDF state
  const [pdfFile, setPdfFile] = useState(null)
  const [pdfData, setPdfData] = useState(null)
  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [zoom, setZoom] = useState(100)
  const [pdfDimensions, setPdfDimensions] = useState({ width: 0, height: 0 })
  
  // Signature state
  const [signatures, setSignatures] = useState([])
  const [placedSignatures, setPlacedSignatures] = useState([])
  const [selectedSignature, setSelectedSignature] = useState(null)
  const [draggingSignature, setDraggingSignature] = useState(null)
  
  // Modal state
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showSignatureModal, setShowSignatureModal] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  
  // History for undo/redo
  const [history, setHistory] = useState([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  
  // Documents list
  const [documents, setDocuments] = useState([])
  
  // Refs
  const pdfContainerRef = useRef(null)
  
  // Load signatures and documents from localStorage on mount
  useEffect(() => {
    const savedSignatures = localStorage.getItem('signflow_signatures')
    if (savedSignatures) {
      setSignatures(JSON.parse(savedSignatures))
    }
    
    const savedDocuments = localStorage.getItem('signflow_documents')
    if (savedDocuments) {
      setDocuments(JSON.parse(savedDocuments))
    }
  }, [])
  
  // Save signatures to localStorage
  useEffect(() => {
    if (signatures.length > 0) {
      localStorage.setItem('signflow_signatures', JSON.stringify(signatures))
    }
  }, [signatures])
  
  // Save documents to localStorage
  useEffect(() => {
    if (documents.length > 0) {
      localStorage.setItem('signflow_documents', JSON.stringify(documents))
    }
  }, [documents])
  
  // PDF Upload handlers
  const onDrop = useCallback(async (acceptedFiles) => {
    const file = acceptedFiles[0]
    if (!file) return
    
    // Validate file type
    if (file.type !== 'application/pdf') {
      toast.error('Only PDF files are allowed')
      return
    }
    
    // Validate file size (25MB)
    if (file.size > 25 * 1024 * 1024) {
      toast.error('File size exceeds 25MB limit')
      return
    }
    
    // Simulate upload progress
    setUploadProgress(0)
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval)
          return 90
        }
        return prev + 10
      })
    }, 100)
    
    try {
      // Read file as ArrayBuffer to validate
      const arrayBuffer = await file.arrayBuffer()
      
      // Create a copy for pdf-lib (to avoid ArrayBuffer detachment issue)
      const pdfDataCopy = arrayBuffer.slice(0)
      
      // Try to load with pdf-lib to validate
      await PDFDocument.load(pdfDataCopy)
      
      // If successful, set file
      setUploadProgress(100)
      clearInterval(progressInterval)
      
      setPdfFile(file)
      // Store the file itself - we'll re-read when needed
      setPdfData(file)
      
      // Add to documents list
      const newDoc = {
        id: uuidv4(),
        name: file.name,
        size: file.size,
        uploadedAt: new Date().toISOString(),
        status: 'uploaded'
      }
      setDocuments(prev => [newDoc, ...prev])
      
      setTimeout(() => {
        setShowUploadModal(false)
        setView('editor')
        setPlacedSignatures([])
        setHistory([])
        setHistoryIndex(-1)
        toast.success('PDF uploaded successfully!')
      }, 500)
      
    } catch (error) {
      clearInterval(progressInterval)
      setUploadProgress(0)
      toast.error('This PDF file is corrupted or invalid')
      console.error('PDF validation error:', error)
    }
  }, [])
  
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1
  })
  
  // PDF document load handlers
  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages)
    setCurrentPage(1)
  }
  
  const onPageLoadSuccess = (page) => {
    setPdfDimensions({
      width: page.width,
      height: page.height
    })
  }
  
  // Signature placement handlers
  const handleDragStart = (signature) => {
    setDraggingSignature(signature)
  }
  
  const handleDragEnd = () => {
    setDraggingSignature(null)
  }
  
  const handleDropOnPdf = (e) => {
    if (!draggingSignature || !pdfContainerRef.current) return
    
    const rect = pdfContainerRef.current.getBoundingClientRect()
    const x = (e.clientX - rect.left) / (zoom / 100)
    const y = (e.clientY - rect.top) / (zoom / 100)
    
    const newPlacement = {
      id: uuidv4(),
      signatureId: draggingSignature.id,
      imageData: draggingSignature.imageData,
      x: x - 75, // Center signature
      y: y - 25,
      width: 150,
      height: 50,
      rotation: 0,
      page: currentPage
    }
    
    addToHistory([...placedSignatures, newPlacement])
    setPlacedSignatures(prev => [...prev, newPlacement])
    setSelectedSignature(newPlacement.id)
    setDraggingSignature(null)
    toast.success('Signature placed!')
  }
  
  // History management
  const addToHistory = (newState) => {
    const newHistory = history.slice(0, historyIndex + 1)
    newHistory.push(newState)
    setHistory(newHistory)
    setHistoryIndex(newHistory.length - 1)
  }
  
  const undo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1)
      setPlacedSignatures(history[historyIndex - 1])
    } else if (historyIndex === 0) {
      setHistoryIndex(-1)
      setPlacedSignatures([])
    }
  }
  
  const redo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1)
      setPlacedSignatures(history[historyIndex + 1])
    }
  }
  
  // Signature manipulation
  const updateSignaturePlacement = (id, updates) => {
    const newPlacements = placedSignatures.map(sig =>
      sig.id === id ? { ...sig, ...updates } : sig
    )
    addToHistory(newPlacements)
    setPlacedSignatures(newPlacements)
  }
  
  const deleteSignaturePlacement = (id) => {
    const newPlacements = placedSignatures.filter(sig => sig.id !== id)
    addToHistory(newPlacements)
    setPlacedSignatures(newPlacements)
    setSelectedSignature(null)
    toast.success('Signature removed')
  }
  
  const duplicateSignaturePlacement = (id) => {
    const sig = placedSignatures.find(s => s.id === id)
    if (sig) {
      const newSig = {
        ...sig,
        id: uuidv4(),
        x: sig.x + 20,
        y: sig.y + 20
      }
      const newPlacements = [...placedSignatures, newSig]
      addToHistory(newPlacements)
      setPlacedSignatures(newPlacements)
      setSelectedSignature(newSig.id)
      toast.success('Signature duplicated')
    }
  }
  
  // Download signed PDF
  const downloadSignedPdf = async () => {
    console.log('Download started, placedSignatures:', placedSignatures.length)
    
    if (placedSignatures.length === 0) {
      toast.error('Please place at least one signature before downloading')
      return
    }
    
    if (!pdfData) {
      toast.error('No PDF loaded')
      return
    }
    
    try {
      toast.loading('Generating signed PDF...', { id: 'download' })
      console.log('Loading PDF document...')
      
      // Re-read the file to get fresh ArrayBuffer (avoids detached buffer issue)
      const freshArrayBuffer = await pdfData.arrayBuffer()
      
      const pdfDoc = await PDFDocument.load(freshArrayBuffer)
      const pages = pdfDoc.getPages()
      console.log('PDF loaded, pages:', pages.length)
      
      for (const placement of placedSignatures) {
        console.log('Processing placement:', placement.id, 'page:', placement.page)
        const page = pages[placement.page - 1]
        if (!page) {
          console.log('Page not found:', placement.page)
          continue
        }
        
        // Get page dimensions
        const { width: pageWidth, height: pageHeight } = page.getSize()
        console.log('Page dimensions:', pageWidth, 'x', pageHeight)
        
        // Convert base64 to bytes
        const imageDataStr = placement.imageData
        if (!imageDataStr || !imageDataStr.includes(',')) {
          console.error('Invalid image data for placement:', placement.id)
          continue
        }
        
        console.log('Image data type:', imageDataStr.substring(0, 50))
        const base64Data = imageDataStr.split(',')[1]
        const imageBytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0))
        console.log('Image bytes length:', imageBytes.length)
        
        // Embed image - always use PNG since we generate PNG from canvas
        let image
        try {
          if (imageDataStr.includes('image/png')) {
            console.log('Embedding as PNG...')
            image = await pdfDoc.embedPng(imageBytes)
          } else if (imageDataStr.includes('image/jpeg') || imageDataStr.includes('image/jpg')) {
            console.log('Embedding as JPG...')
            image = await pdfDoc.embedJpg(imageBytes)
          } else {
            // Default to PNG
            console.log('Defaulting to PNG...')
            image = await pdfDoc.embedPng(imageBytes)
          }
          console.log('Image embedded successfully')
        } catch (embedError) {
          console.error('Error embedding image:', embedError)
          // Try the other format
          try {
            console.log('Trying JPG fallback...')
            image = await pdfDoc.embedJpg(imageBytes)
          } catch (e) {
            console.error('Failed to embed image in any format:', e)
            continue
          }
        }
        
        // Calculate position (PDF coordinates are from bottom-left)
        // Use page dimensions directly if pdfDimensions not set
        const displayWidth = pdfDimensions.width || pageWidth
        const scaleFactor = pageWidth / displayWidth
        const x = placement.x * scaleFactor
        const y = pageHeight - (placement.y * scaleFactor) - (placement.height * scaleFactor)
        
        console.log('Drawing at:', x, y, 'size:', placement.width * scaleFactor, placement.height * scaleFactor)
        
        // Draw image
        page.drawImage(image, {
          x: Math.max(0, x),
          y: Math.max(0, y),
          width: placement.width * scaleFactor,
          height: placement.height * scaleFactor,
        })
      }
      
      console.log('Saving PDF...')
      // Save and download
      const pdfBytes = await pdfDoc.save()
      console.log('PDF saved, bytes:', pdfBytes.length)
      
      const blob = new Blob([pdfBytes], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      
      const link = document.createElement('a')
      link.href = url
      link.download = pdfFile?.name?.replace('.pdf', '_signed.pdf') || 'signed_document.pdf'
      document.body.appendChild(link)
      console.log('Triggering download...')
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      
      // Update document status
      if (pdfFile?.name) {
        setDocuments(prev => prev.map(doc => 
          doc.name === pdfFile.name ? { ...doc, status: 'signed' } : doc
        ))
      }
      
      console.log('Download complete!')
      toast.success('Download complete!', { id: 'download' })
    } catch (error) {
      console.error('Error generating PDF:', error)
      toast.error(`Failed to generate signed PDF: ${error.message}`, { id: 'download' })
    }
  }
  
  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (view !== 'editor') return
      
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        if (e.shiftKey) {
          redo()
        } else {
          undo()
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault()
        redo()
      }
      if (e.key === 'Delete' && selectedSignature) {
        deleteSignaturePlacement(selectedSignature)
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [view, selectedSignature, historyIndex, history])
  
  // Delete signature from library
  const deleteSignature = (id) => {
    setSignatures(prev => prev.filter(s => s.id !== id))
    toast.success('Signature deleted')
  }
  
  // Delete document
  const deleteDocument = (id) => {
    setDocuments(prev => prev.filter(d => d.id !== id))
    toast.success('Document deleted')
  }
  
  // Get selected placement for properties panel
  const selectedPlacement = placedSignatures.find(s => s.id === selectedSignature)
  
  return (
    <div className="min-h-screen bg-background">
      {/* Dashboard View */}
      {view === 'dashboard' && (
        <div className="flex h-screen">
          {/* Sidebar */}
          <div className="w-64 bg-sidebar border-r border-sidebar-border flex flex-col">
            <div className="p-4 border-b border-sidebar-border">
              <div className="flex items-center gap-2">
                <FileSignature className="w-8 h-8 text-primary" />
                <span className="text-xl font-bold">SignFlow</span>
              </div>
            </div>
            
            <nav className="flex-1 p-4 space-y-2">
              <Button
                onClick={() => setShowUploadModal(true)}
                className="w-full justify-start gap-2 bg-primary hover:bg-primary/90"
              >
                <Plus className="w-4 h-4" />
                New Document
              </Button>
              
              <Separator className="my-4" />
              
              <Button
                variant={sidebarItem === 'documents' ? 'secondary' : 'ghost'}
                className="w-full justify-start gap-2"
                onClick={() => setSidebarItem('documents')}
              >
                <Files className="w-4 h-4" />
                My Documents
              </Button>
              
              <Button
                variant={sidebarItem === 'signatures' ? 'secondary' : 'ghost'}
                className="w-full justify-start gap-2"
                onClick={() => setSidebarItem('signatures')}
              >
                <Library className="w-4 h-4" />
                Signature Library
              </Button>
              
              <Button
                variant={sidebarItem === 'settings' ? 'secondary' : 'ghost'}
                className="w-full justify-start gap-2"
                onClick={() => setSidebarItem('settings')}
              >
                <Settings className="w-4 h-4" />
                Settings
              </Button>
            </nav>
            
            <div className="p-4 border-t border-sidebar-border">
              <p className="text-xs text-muted-foreground">SignFlow v1.0</p>
            </div>
          </div>
          
          {/* Main Content */}
          <div className="flex-1 flex flex-col">
            {/* Header */}
            <header className="h-16 border-b border-border flex items-center justify-between px-6">
              <h1 className="text-xl font-semibold">
                {sidebarItem === 'documents' && 'My Documents'}
                {sidebarItem === 'signatures' && 'Signature Library'}
                {sidebarItem === 'settings' && 'Settings'}
              </h1>
            </header>
            
            {/* Content Area */}
            <ScrollArea className="flex-1 p-6">
              {/* Documents View */}
              {sidebarItem === 'documents' && (
                <div>
                  {documents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20">
                      <FileText className="w-16 h-16 text-muted-foreground mb-4" />
                      <h2 className="text-xl font-semibold mb-2">No documents yet</h2>
                      <p className="text-muted-foreground mb-6">Upload your first PDF to get started</p>
                      <Button onClick={() => setShowUploadModal(true)}>
                        <Plus className="w-4 h-4 mr-2" />
                        Upload PDF
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {documents.map((doc) => (
                        <Card key={doc.id} className="group hover:shadow-lg transition-shadow cursor-pointer">
                          <CardContent className="p-4">
                            <div className="aspect-[3/4] bg-muted rounded-lg flex items-center justify-center mb-3 relative">
                              <FileText className="w-12 h-12 text-muted-foreground" />
                              <div className="absolute top-2 right-2">
                                <span className={`text-xs px-2 py-1 rounded-full ${doc.status === 'signed' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                                  {doc.status === 'signed' ? 'Signed' : 'Uploaded'}
                                </span>
                              </div>
                            </div>
                            <h3 className="font-medium truncate mb-1" title={doc.name}>{doc.name}</h3>
                            <p className="text-sm text-muted-foreground mb-3">
                              {(doc.size / 1024).toFixed(1)} KB • {new Date(doc.uploadedAt).toLocaleDateString()}
                            </p>
                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button size="sm" variant="outline" className="flex-1" onClick={() => deleteDocument(doc.id)}>
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              )}
              
              {/* Signatures View */}
              {sidebarItem === 'signatures' && (
                <div>
                  <div className="flex justify-between items-center mb-6">
                    <p className="text-muted-foreground">
                      {signatures.length}/3 signatures saved
                    </p>
                    <Button 
                      onClick={() => setShowSignatureModal(true)}
                      disabled={signatures.length >= 3}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Create Signature
                    </Button>
                  </div>
                  
                  {signatures.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20">
                      <PenTool className="w-16 h-16 text-muted-foreground mb-4" />
                      <h2 className="text-xl font-semibold mb-2">No signatures yet</h2>
                      <p className="text-muted-foreground mb-6">Create your first signature to use on documents</p>
                      <Button onClick={() => setShowSignatureModal(true)}>
                        <Plus className="w-4 h-4 mr-2" />
                        Create Signature
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {signatures.map((sig) => (
                        <Card key={sig.id} className="group">
                          <CardContent className="p-4">
                            <div className="bg-white border rounded-lg p-4 mb-3 flex items-center justify-center h-24">
                              <img src={sig.imageData} alt={sig.name} className="max-h-full max-w-full object-contain" />
                            </div>
                            <div className="flex justify-between items-center">
                              <div>
                                <h3 className="font-medium">{sig.name}</h3>
                                <p className="text-xs text-muted-foreground capitalize">{sig.type}</p>
                              </div>
                              <Button size="sm" variant="ghost" onClick={() => deleteSignature(sig.id)}>
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              )}
              
              {/* Settings View */}
              {sidebarItem === 'settings' && (
                <div className="max-w-2xl">
                  <Card>
                    <CardContent className="p-6">
                      <h2 className="text-lg font-semibold mb-4">Account Settings</h2>
                      <p className="text-muted-foreground mb-6">Manage your account preferences</p>
                      
                      <div className="space-y-4">
                        <div>
                          <Label>Storage Used</Label>
                          <Progress value={33} className="mt-2" />
                          <p className="text-sm text-muted-foreground mt-1">
                            {signatures.length} signatures, {documents.length} documents
                          </p>
                        </div>
                        
                        <Separator />
                        
                        <div>
                          <h3 className="font-medium mb-2">Data Management</h3>
                          <Button variant="destructive" size="sm" onClick={() => {
                            localStorage.removeItem('signflow_signatures')
                            localStorage.removeItem('signflow_documents')
                            setSignatures([])
                            setDocuments([])
                            toast.success('All data cleared')
                          }}>
                            Clear All Data
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </ScrollArea>
          </div>
        </div>
      )}
      
      {/* Editor View */}
      {view === 'editor' && (
        <div className="flex flex-col h-screen">
          {/* Top Toolbar */}
          <header className="h-14 border-b border-border flex items-center justify-between px-4 bg-background">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={() => {
                if (placedSignatures.length > 0) {
                  if (confirm('Leave editor? Unsaved changes will be lost.')) {
                    setView('dashboard')
                  }
                } else {
                  setView('dashboard')
                }
              }}>
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
              <Separator orientation="vertical" className="h-6" />
              <span className="text-sm font-medium truncate max-w-[200px]" title={pdfFile?.name}>
                {pdfFile?.name}
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={undo} disabled={historyIndex < 0}>
                <Undo2 className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={redo} disabled={historyIndex >= history.length - 1}>
                <Redo2 className="w-4 h-4" />
              </Button>
              <Separator orientation="vertical" className="h-6 mx-2" />
              <Button onClick={downloadSignedPdf} className="bg-green-600 hover:bg-green-700">
                <Download className="w-4 h-4 mr-2" />
                Download Signed PDF
              </Button>
            </div>
          </header>
          
          {/* Editor Layout */}
          <div className="flex flex-1 overflow-hidden">
            {/* Left Panel - Signature Library */}
            <div className="w-64 border-r border-border flex flex-col bg-sidebar">
              <div className="p-3 border-b border-sidebar-border">
                <Button 
                  size="sm" 
                  className="w-full" 
                  onClick={() => setShowSignatureModal(true)}
                  disabled={signatures.length >= 3}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Signature
                </Button>
              </div>
              
              <ScrollArea className="flex-1 p-3">
                <p className="text-xs text-muted-foreground mb-3 uppercase tracking-wide">Drag to place</p>
                {signatures.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No signatures yet. Create one to get started.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {signatures.map((sig) => (
                      <div
                        key={sig.id}
                        draggable
                        onDragStart={() => handleDragStart(sig)}
                        onDragEnd={handleDragEnd}
                        className="bg-white border rounded-lg p-3 cursor-grab active:cursor-grabbing hover:border-primary hover:shadow-md transition-all"
                      >
                        <img src={sig.imageData} alt={sig.name} className="max-h-12 max-w-full object-contain mx-auto" />
                        <p className="text-xs text-center text-muted-foreground mt-2 truncate">{sig.name}</p>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>
            
            {/* Center - PDF Canvas */}
            <div className="flex-1 flex flex-col bg-muted">
              {/* Zoom and Page Controls */}
              <div className="h-12 border-b border-border flex items-center justify-center gap-4 bg-background px-4">
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setZoom(Math.max(50, zoom - 25))}>
                    <ZoomOut className="w-4 h-4" />
                  </Button>
                  <span className="text-sm w-16 text-center">{zoom}%</span>
                  <Button variant="ghost" size="sm" onClick={() => setZoom(Math.min(200, zoom + 25))}>
                    <ZoomIn className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setZoom(100)}>
                    <Maximize className="w-4 h-4" />
                  </Button>
                </div>
                
                <Separator orientation="vertical" className="h-6" />
                
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setCurrentPage(Math.max(1, currentPage - 1))} disabled={currentPage <= 1}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm">Page {currentPage} of {numPages}</span>
                  <Button variant="ghost" size="sm" onClick={() => setCurrentPage(Math.min(numPages, currentPage + 1))} disabled={currentPage >= numPages}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              
              {/* PDF Viewer */}
              <div className="flex-1 overflow-auto p-4 flex justify-center">
                <div 
                  ref={pdfContainerRef}
                  className="relative shadow-lg bg-white"
                  style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDropOnPdf}
                  onClick={(e) => {
                    if (e.target === pdfContainerRef.current) {
                      setSelectedSignature(null)
                    }
                  }}
                >
                  <Document file={pdfData} onLoadSuccess={onDocumentLoadSuccess}>
                    <Page 
                      pageNumber={currentPage} 
                      onLoadSuccess={onPageLoadSuccess}
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                    />
                  </Document>
                  
                  {/* Placed Signatures Overlay */}
                  {placedSignatures
                    .filter(sig => sig.page === currentPage)
                    .map((placement) => (
                      <SignaturePlacement
                        key={placement.id}
                        placement={placement}
                        isSelected={selectedSignature === placement.id}
                        onSelect={() => setSelectedSignature(placement.id)}
                        onUpdate={(updates) => updateSignaturePlacement(placement.id, updates)}
                        onDelete={() => deleteSignaturePlacement(placement.id)}
                      />
                    ))}
                </div>
              </div>
            </div>
            
            {/* Right Panel - Properties */}
            <div className="w-64 border-l border-border bg-sidebar flex flex-col">
              <div className="p-3 border-b border-sidebar-border">
                <h3 className="font-medium text-sm">Properties</h3>
              </div>
              
              <ScrollArea className="flex-1 p-3">
                {selectedPlacement ? (
                  <div className="space-y-4">
                    <div>
                      <Label className="text-xs">Width (px)</Label>
                      <Input
                        type="number"
                        value={Math.round(selectedPlacement.width)}
                        onChange={(e) => updateSignaturePlacement(selectedPlacement.id, { width: Number(e.target.value) })}
                        className="mt-1"
                      />
                    </div>
                    
                    <div>
                      <Label className="text-xs">Height (px)</Label>
                      <Input
                        type="number"
                        value={Math.round(selectedPlacement.height)}
                        onChange={(e) => updateSignaturePlacement(selectedPlacement.id, { height: Number(e.target.value) })}
                        className="mt-1"
                      />
                    </div>
                    
                    <div>
                      <Label className="text-xs">Rotation</Label>
                      <RadioGroup
                        value={String(selectedPlacement.rotation)}
                        onValueChange={(val) => updateSignaturePlacement(selectedPlacement.id, { rotation: Number(val) })}
                        className="mt-2 flex gap-2"
                      >
                        {[0, 90, 180, 270].map((angle) => (
                          <div key={angle} className="flex items-center">
                            <RadioGroupItem value={String(angle)} id={`rot-${angle}`} />
                            <Label htmlFor={`rot-${angle}`} className="ml-1 text-xs">{angle}°</Label>
                          </div>
                        ))}
                      </RadioGroup>
                    </div>
                    
                    <Separator />
                    
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => duplicateSignaturePlacement(selectedPlacement.id)}
                      >
                        <Copy className="w-4 h-4 mr-1" />
                        Duplicate
                      </Button>
                    </div>
                    
                    <Button
                      variant="destructive"
                      size="sm"
                      className="w-full"
                      onClick={() => deleteSignaturePlacement(selectedPlacement.id)}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </Button>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Move className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground">
                      Select a signature on the document to edit its properties
                    </p>
                  </div>
                )}
              </ScrollArea>
            </div>
          </div>
        </div>
      )}
      
      {/* Upload Modal */}
      <Dialog open={showUploadModal} onOpenChange={setShowUploadModal}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload PDF Document</DialogTitle>
            <DialogDescription>
              Upload a PDF file to add your electronic signature
            </DialogDescription>
          </DialogHeader>
          
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
            }`}
          >
            <input {...getInputProps()} />
            <Upload className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            {isDragActive ? (
              <p className="text-primary font-medium">Drop the PDF here...</p>
            ) : (
              <>
                <p className="font-medium mb-1">Drag & drop your PDF here</p>
                <p className="text-sm text-muted-foreground">or click to browse</p>
              </>
            )}
            <p className="text-xs text-muted-foreground mt-4">Maximum file size: 25MB</p>
          </div>
          
          {uploadProgress > 0 && uploadProgress < 100 && (
            <div className="mt-4">
              <Progress value={uploadProgress} />
              <p className="text-sm text-muted-foreground mt-2 text-center">Uploading... {uploadProgress}%</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
      
      {/* Signature Creation Modal */}
      <SignatureCreationModal
        open={showSignatureModal}
        onClose={() => setShowSignatureModal(false)}
        onSave={(signature) => {
          setSignatures(prev => [...prev, signature])
          setShowSignatureModal(false)
          toast.success('Signature saved!')
        }}
        maxSignatures={3}
        currentCount={signatures.length}
      />
    </div>
  )
}

// Signature Placement Component
function SignaturePlacement({ placement, isSelected, onSelect, onUpdate, onDelete }) {
  const [isDragging, setIsDragging] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const [startPos, setStartPos] = useState({ x: 0, y: 0 })
  const [startSize, setStartSize] = useState({ width: 0, height: 0 })
  
  const handleMouseDown = (e) => {
    if (e.target.classList.contains('resize-handle')) return
    e.stopPropagation()
    setIsDragging(true)
    setStartPos({ x: e.clientX - placement.x, y: e.clientY - placement.y })
    onSelect()
  }
  
  const handleResizeMouseDown = (e) => {
    e.stopPropagation()
    setIsResizing(true)
    setStartPos({ x: e.clientX, y: e.clientY })
    setStartSize({ width: placement.width, height: placement.height })
    onSelect()
  }
  
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (isDragging) {
        onUpdate({
          x: e.clientX - startPos.x,
          y: e.clientY - startPos.y
        })
      }
      if (isResizing) {
        const dx = e.clientX - startPos.x
        const dy = e.clientY - startPos.y
        const aspectRatio = startSize.width / startSize.height
        const newWidth = Math.max(50, startSize.width + dx)
        const newHeight = newWidth / aspectRatio
        onUpdate({ width: newWidth, height: newHeight })
      }
    }
    
    const handleMouseUp = () => {
      setIsDragging(false)
      setIsResizing(false)
    }
    
    if (isDragging || isResizing) {
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)
    }
    
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging, isResizing, startPos, startSize, onUpdate])
  
  return (
    <div
      className={`signature-overlay ${isSelected ? 'selected' : ''}`}
      style={{
        left: placement.x,
        top: placement.y,
        width: placement.width,
        height: placement.height,
        transform: `rotate(${placement.rotation}deg)`,
        cursor: isDragging ? 'grabbing' : 'grab'
      }}
      onMouseDown={handleMouseDown}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
    >
      <img
        src={placement.imageData}
        alt="Signature"
        className="w-full h-full object-contain pointer-events-none"
        draggable={false}
      />
      {isSelected && (
        <div
          className="resize-handle se"
          onMouseDown={handleResizeMouseDown}
        />
      )}
    </div>
  )
}

// Signature Creation Modal Component
function SignatureCreationModal({ open, onClose, onSave, maxSignatures, currentCount }) {
  const [activeTab, setActiveTab] = useState('draw')
  const [signatureName, setSignatureName] = useState('')
  const [typedName, setTypedName] = useState('')
  const [selectedFont, setSelectedFont] = useState(SIGNATURE_FONTS[0].id)
  const [penColor, setPenColor] = useState('#000000')
  const [penWidth, setPenWidth] = useState([2])
  const [uploadedImage, setUploadedImage] = useState(null)
  
  const canvasRef = useRef(null)
  const ctxRef = useRef(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasDrawing, setHasDrawing] = useState(false)
  
  // Initialize canvas
  useEffect(() => {
    if (open && activeTab === 'draw') {
      // Small delay to ensure canvas is rendered
      const timer = setTimeout(() => {
        if (canvasRef.current) {
          const canvas = canvasRef.current
          const ctx = canvas.getContext('2d')
          
          // Set canvas size for retina
          const dpr = window.devicePixelRatio || 1
          const rect = canvas.getBoundingClientRect()
          
          // Only set dimensions if they're valid
          if (rect.width > 0 && rect.height > 0) {
            canvas.width = rect.width * dpr
            canvas.height = rect.height * dpr
            ctx.scale(dpr, dpr)
            
            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'
            ctx.strokeStyle = penColor
            ctx.lineWidth = penWidth[0]
            ctxRef.current = ctx
            
            // Clear canvas with white background
            ctx.fillStyle = 'white'
            ctx.fillRect(0, 0, rect.width, rect.height)
          }
        }
      }, 100)
      
      return () => clearTimeout(timer)
    }
  }, [open, activeTab])
  
  // Update pen settings
  useEffect(() => {
    if (ctxRef.current) {
      ctxRef.current.strokeStyle = penColor
      ctxRef.current.lineWidth = penWidth[0]
    }
  }, [penColor, penWidth])
  
  const startDrawing = (e) => {
    if (!canvasRef.current || !ctxRef.current) return
    
    e.preventDefault()
    const rect = canvasRef.current.getBoundingClientRect()
    const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left
    const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top
    
    ctxRef.current.beginPath()
    ctxRef.current.moveTo(x, y)
    setIsDrawing(true)
  }
  
  const draw = (e) => {
    if (!isDrawing || !canvasRef.current || !ctxRef.current) return
    
    e.preventDefault()
    const rect = canvasRef.current.getBoundingClientRect()
    const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left
    const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top
    
    ctxRef.current.lineTo(x, y)
    ctxRef.current.stroke()
    setHasDrawing(true)
  }
  
  const stopDrawing = () => {
    if (isDrawing && ctxRef.current) {
      ctxRef.current.closePath()
      setIsDrawing(false)
    }
  }
  
  const clearCanvas = () => {
    if (!canvasRef.current || !ctxRef.current) return
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    ctxRef.current.fillStyle = 'white'
    ctxRef.current.fillRect(0, 0, rect.width, rect.height)
    setHasDrawing(false)
  }
  
  const getCanvasImage = () => {
    const canvas = canvasRef.current
    
    // Create a new canvas to trim whitespace
    const tempCanvas = document.createElement('canvas')
    const tempCtx = tempCanvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    tempCanvas.width = rect.width
    tempCanvas.height = rect.height
    
    // Draw original canvas
    tempCtx.drawImage(canvas, 0, 0, rect.width, rect.height)
    
    return tempCanvas.toDataURL('image/png')
  }
  
  const generateTypedSignature = async () => {
    const font = SIGNATURE_FONTS.find(f => f.id === selectedFont)
    const fontFamily = font?.fontFamily || 'Dancing Script'
    
    // Ensure font is loaded
    try {
      await document.fonts.load(`48px "${fontFamily}"`)
    } catch (e) {
      console.warn('Font load warning:', e)
    }
    
    const canvas = document.createElement('canvas')
    canvas.width = 400
    canvas.height = 100
    const ctx = canvas.getContext('2d')
    
    // White background
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 400, 100)
    
    // Draw text
    ctx.font = `48px "${fontFamily}"`
    ctx.fillStyle = '#000000'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(typedName, 200, 50)
    
    return canvas.toDataURL('image/png')
  }
  
  const handleImageUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file')
      return
    }
    
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be less than 2MB')
      return
    }
    
    const reader = new FileReader()
    reader.onload = (e) => {
      setUploadedImage(e.target?.result)
    }
    reader.readAsDataURL(file)
  }
  
  const handleSave = async () => {
    if (!signatureName.trim()) {
      toast.error('Please enter a name for your signature')
      return
    }
    
    if (currentCount >= maxSignatures) {
      toast.error(`Maximum ${maxSignatures} signatures allowed`)
      return
    }
    
    let imageData = ''
    let type = activeTab
    
    if (activeTab === 'draw') {
      if (!hasDrawing) {
        toast.error('Please draw your signature')
        return
      }
      imageData = getCanvasImage()
    } else if (activeTab === 'type') {
      if (!typedName.trim()) {
        toast.error('Please enter your name')
        return
      }
      imageData = await generateTypedSignature()
    } else if (activeTab === 'upload') {
      if (!uploadedImage) {
        toast.error('Please upload an image')
        return
      }
      imageData = uploadedImage
    }
    
    onSave({
      id: uuidv4(),
      name: signatureName,
      type,
      imageData,
      createdAt: new Date().toISOString()
    })
    
    // Reset form
    setSignatureName('')
    setTypedName('')
    setSelectedFont(SIGNATURE_FONTS[0].id)
    setUploadedImage(null)
    setHasDrawing(false)
  }
  
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create Signature</DialogTitle>
          <DialogDescription>
            Create your electronic signature using one of the methods below
          </DialogDescription>
        </DialogHeader>
        
        <div className="mb-4">
          <Label htmlFor="sig-name">Signature Name</Label>
          <Input
            id="sig-name"
            placeholder="e.g., Formal Signature, Initials"
            value={signatureName}
            onChange={(e) => setSignatureName(e.target.value)}
            className="mt-1"
          />
        </div>
        
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="draw" className="gap-2">
              <PenTool className="w-4 h-4" />
              Draw
            </TabsTrigger>
            <TabsTrigger value="type" className="gap-2">
              <Type className="w-4 h-4" />
              Type
            </TabsTrigger>
            <TabsTrigger value="upload" className="gap-2">
              <ImageIcon className="w-4 h-4" />
              Upload
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="draw" className="mt-4">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Label className="text-xs">Color:</Label>
                  <input
                    type="color"
                    value={penColor}
                    onChange={(e) => setPenColor(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer"
                  />
                  <Button
                    size="sm"
                    variant={penColor === '#000000' ? 'default' : 'outline'}
                    onClick={() => setPenColor('#000000')}
                  >
                    Black
                  </Button>
                  <Button
                    size="sm"
                    variant={penColor === '#1e40af' ? 'default' : 'outline'}
                    onClick={() => setPenColor('#1e40af')}
                  >
                    Blue
                  </Button>
                </div>
                <div className="flex items-center gap-2 flex-1">
                  <Label className="text-xs">Width:</Label>
                  <Slider
                    value={penWidth}
                    onValueChange={setPenWidth}
                    min={1}
                    max={5}
                    step={1}
                    className="w-24"
                  />
                  <span className="text-xs text-muted-foreground">{penWidth[0]}px</span>
                </div>
              </div>
              
              <div className="border rounded-lg bg-white">
                <canvas
                  ref={canvasRef}
                  className="drawing-canvas w-full"
                  style={{ height: '150px' }}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                />
              </div>
              
              <Button variant="outline" size="sm" onClick={clearCanvas}>
                <Trash2 className="w-4 h-4 mr-2" />
                Clear
              </Button>
            </div>
          </TabsContent>
          
          <TabsContent value="type" className="mt-4">
            <div className="space-y-4">
              <div>
                <Label htmlFor="typed-name">Your Name</Label>
                <Input
                  id="typed-name"
                  placeholder="Enter your name"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label className="mb-2 block">Choose a Style</Label>
                <ScrollArea className="h-[280px] pr-4">
                  <RadioGroup value={selectedFont} onValueChange={setSelectedFont} className="space-y-2">
                    {SIGNATURE_FONTS.map((font) => (
                      <div key={font.id} className="flex items-center">
                        <RadioGroupItem value={font.id} id={font.id} />
                        <Label
                          htmlFor={font.id}
                          className={`ml-3 flex-1 py-2 px-4 rounded-lg border cursor-pointer hover:bg-muted ${selectedFont === font.id ? 'border-primary bg-primary/5' : ''}`}
                        >
                          <span className="text-xs text-muted-foreground block mb-1">{font.name}</span>
                          <span className={`${font.className} text-2xl`}>
                            {typedName || 'Your Name'}
                          </span>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </ScrollArea>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="upload" className="mt-4">
            <div className="space-y-4">
              <div
                className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => document.getElementById('sig-upload')?.click()}
              >
                <input
                  id="sig-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/jpg"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <ImageIcon className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">Click to upload PNG or JPG</p>
                <p className="text-xs text-muted-foreground mt-1">Max 2MB</p>
              </div>
              
              {uploadedImage && (
                <div className="border rounded-lg p-4 bg-white">
                  <p className="text-xs text-muted-foreground mb-2">Preview:</p>
                  <img src={uploadedImage} alt="Uploaded signature" className="max-h-24 mx-auto" />
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
        
        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            <Check className="w-4 h-4 mr-2" />
            Save Signature
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
