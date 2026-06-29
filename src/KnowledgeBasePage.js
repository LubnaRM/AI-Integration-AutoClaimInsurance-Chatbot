import React, { useState, useEffect, useRef } from 'react';

export default function KnowledgeBasePage() {
  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('general');
  const fileRef = useRef(null);

  const loadDocuments = async () => {
    try {
      const res = await fetch('/api/documents');
      if (res.ok) {
        const data = await res.json();
        setDocuments(data);
      }
    } catch {
      setDocuments([]);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setMessage('Please select a file (PDF, TXT, or MD).');
      return;
    }

    setUploading(true);
    setMessage('Uploading and embedding document…');

    const form = new FormData();
    form.append('file', file);
    form.append('category', category);

    try {
      const res = await fetch('/api/documents/ingest', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) {
        setMessage(`Error: ${data.error || 'Upload failed'}`);
      } else {
        setMessage(`Uploaded "${data.filename}" — ${data.chunksCreated} chunks embedded.`);
        if (fileRef.current) fileRef.current.value = '';
        await loadDocuments();
      }
    } catch {
      setMessage('Upload failed. Ensure the RAG API is running (npm start).');
    }
    setUploading(false);
  };

  return (
    <div className="hiw-body">
      <div className="hiw-intro">
        <i className="fa-solid fa-database hiw-intro-icon" />
        <div>
          <h2>Knowledge Base</h2>
          <p>Upload internal documents (PDF, TXT, MD) to embed in PostgreSQL. The AI agent searches this knowledge base via the <strong>get_relevant_information</strong> tool (50% similarity minimum).</p>
        </div>
      </div>

      <form className="kb-upload" onSubmit={handleUpload}>
        <div className="kb-upload-row">
          <label>
            <i className="fa-solid fa-file-arrow-up" /> Document
            <input ref={fileRef} type="file" accept=".pdf,.txt,.md" disabled={uploading} />
          </label>
          <label>
            Category
            <select value={category} onChange={e => setCategory(e.target.value)} disabled={uploading}>
              <option value="general">General</option>
              <option value="repair_estimate">Repair Estimate</option>
              <option value="policy_guideline">Policy Guideline</option>
              <option value="parts_pricing">Parts Pricing</option>
            </select>
          </label>
          <button type="submit" className="btn-connect" disabled={uploading}>
            {uploading ? 'Processing…' : 'Upload & Embed'}
          </button>
        </div>
        {message && <p className="kb-message">{message}</p>}
      </form>

      <div className="kb-list">
        <h3><i className="fa-solid fa-folder-open" /> Embedded Documents</h3>
        {documents.length === 0 ? (
          <p style={{ color: '#5a6a7a', fontSize: 14 }}>No documents yet. Upload a file or restart the RAG API to load seed documents.</p>
        ) : (
          <table className="kb-table">
            <thead>
              <tr>
                <th>Filename</th>
                <th>Category</th>
                <th>Status</th>
                <th>Chunks</th>
                <th>Uploaded</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((d) => (
                <tr key={d.id}>
                  <td>{d.filename}</td>
                  <td>{d.category}</td>
                  <td><span className={`kb-status kb-status-${d.status}`}>{d.status}</span></td>
                  <td>{d.chunkCount}</td>
                  <td>{new Date(d.uploadedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
