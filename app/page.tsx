"use client";

import { useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { saveRecording } from "./actions";
import Link from "next/link";
import { FileCode, FilePlus, Trash2, FolderCode } from "lucide-react";

type FileNode = {
  id: string;
  name: string;
  type: "file" | "folder";
  content: string;
};

export default function Home() {
  const recordingRef = useRef<any[]>([]);
  const [logCount, setLogCount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  // VFS State
  const [files, setFiles] = useState<FileNode[]>([
    { id: "initial-file", name: "main.ts", type: "file", content: "" }
  ]);
  const [activeFileId, setActiveFileId] = useState<string>("initial-file");

  const activeFile = files.find(f => f.id === activeFileId);

  const recordEvent = (type: string, payload: any) => {
    const event = {
      t: Date.now(),
      type,
      ...payload
    };
    recordingRef.current.push(event);
    setLogCount(recordingRef.current.length);
  };

  const handleEditorChange = (value: string | undefined, event: any) => {
    if (!activeFileId) return;

    recordEvent("EDIT", {
      fileId: activeFileId,
      changes: event.changes.map((change: any) => ({
        text: change.text,
        range: {
          startLineNumber: change.range.startLineNumber,
          startColumn: change.range.startColumn,
          endLineNumber: change.range.endLineNumber,
          endColumn: change.range.endColumn,
        },
      })),
    });

    setFiles(prev => prev.map(f => f.id === activeFileId ? { ...f, content: value || "" } : f));
  };

  const createFile = () => {
    const name = prompt("File name:");
    if (!name) return;
    const newFile: FileNode = {
      id: Math.random().toString(36).substring(7),
      name,
      type: "file",
      content: ""
    };
    setFiles(prev => [...prev, newFile]);
    setActiveFileId(newFile.id);
    recordEvent("CREATE", { file: newFile });
  };

  const deleteFile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (files.length <= 1) return alert("Keep at least one file");
    
    setFiles(prev => prev.filter(f => f.id !== id));
    if (activeFileId === id) {
      const remaining = files.filter(f => f.id !== id);
      setActiveFileId(remaining[0]?.id || "");
    }
    recordEvent("DELETE", { id });
  };

  const selectFile = (id: string) => {
    setActiveFileId(id);
    recordEvent("SELECT", { id });
  };

  const downloadRecording = async () => {
    if (recordingRef.current.length === 0) return;
    setIsSaving(true);
    try {
      const result = await saveRecording(recordingRef.current);
      if (result.success) alert(`Saved successfully to recordings/${result.filename}`);
    } catch (err) {
      alert(`Error: ${err}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="h-screen w-full flex flex-col bg-[#1e1e1e] text-white overflow-hidden">
      {/* Header */}
      <div className="h-14 border-b border-white/5 flex justify-between items-center px-6 bg-[#252526] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-900/40">
            <FolderCode size={18} />
          </div>
          <h1 className="text-lg font-semibold tracking-tight">CodeRec IDE</h1>
        </div>
        <div className="flex gap-4 items-center">
          <span className="text-xs font-mono text-white/40 uppercase tracking-widest">
            {logCount} Events
          </span>
          <Link 
            href="/replay" 
            className="text-sm font-medium text-white/60 hover:text-white transition-colors"
          >
            Replay Mode
          </Link>
          <button
            onClick={downloadRecording}
            disabled={isSaving}
            className="bg-white text-black px-4 py-1.5 rounded-md text-sm font-bold hover:bg-white/90 transition-all active:scale-95 disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save Session"}
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 border-r border-white/5 bg-[#181818] flex flex-col shrink-0">
          <div className="p-4 flex justify-between items-center border-b border-white/5">
            <span className="text-xs font-bold text-white/40 uppercase tracking-widest">Explorer</span>
            <button onClick={createFile} className="p-1 hover:bg-white/5 rounded transition-colors text-white/60 hover:text-white">
              <FilePlus size={16} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto py-2">
            {files.map(file => (
              <div
                key={file.id}
                onClick={() => selectFile(file.id)}
                className={`group flex items-center justify-between px-4 py-2 cursor-pointer transition-colors ${
                  activeFileId === file.id ? "bg-white/10 text-white" : "text-white/50 hover:bg-white/5 hover:text-white/80"
                }`}
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <FileCode size={14} className={activeFileId === file.id ? "text-blue-400" : "text-white/30"} />
                  <span className="text-sm truncate font-medium">{file.name}</span>
                </div>
                <button 
                  onClick={(e) => deleteFile(file.id, e)} 
                  className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-400 transition-all"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 relative bg-[#1e1e1e]">
          {activeFile ? (
            <Editor
              height="100%"
              theme="vs-dark"
              path={activeFile.name} // This tells Monaco it's a different file
              defaultLanguage="typescript"
              value={activeFile.content}
              onChange={handleEditorChange}
              options={{
                minimap: { enabled: false },
                fontSize: 15,
                lineNumbers: "on",
                padding: { top: 20 },
                automaticLayout: true,
                cursorBlinking: "smooth",
                cursorSmoothCaretAnimation: "on",
                fontFamily: "var(--font-geist-mono)",
              }}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-white/20 select-none">
              Select a file to start recording
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
