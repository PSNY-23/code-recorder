"use client";

import React, { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { getRecording } from "../actions";
import { FileCode, Play, Loader2 } from "lucide-react";

type FileNode = {
  id: string;
  name: string;
  type: "file" | "folder";
  content: string;
};

const ReplayPage = () => {
  const editorRef = useRef<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [recording, setRecording] = useState<any[]>([]);

  // VFS State for Replay
  const [files, setFiles] = useState<FileNode[]>([]);
  const [activeFileId, setActiveFileId] = useState<string>("");
  const [editorContent, setEditorContent] = useState<string>("");

  const activeFile = files.find(f => f.id === activeFileId);

  useEffect(() => {
    const load = async () => {
      const res = await getRecording();
      if (res.success) {
        setRecording(res.data);
      }
    };
    load();
  }, []);

  const handleEditorDidMount = (editor: any) => {
    editorRef.current = editor;
  };

  const startReplay = async () => {
    if (recording.length === 0) return;

    setIsPlaying(true);

    // Use local mutable state so we don't depend on async React state updates
    let localFiles: FileNode[] = [];
    let localActiveFileId = "";
    let localEditorContent = "";

    // Check if recording starts with EDIT events for a file that was never CREATE-d
    // If so, we need to bootstrap that file
    const firstEditEvent = recording.find(e => e.type === "EDIT");
    const firstCreateEvent = recording.find(e => e.type === "CREATE");

    // If the first event is an EDIT (no CREATE before it for that file), bootstrap the file
    if (firstEditEvent) {
      const fileId = firstEditEvent.fileId;
      const hasCreate = recording.some(e => e.type === "CREATE" && e.file?.id === fileId);
      if (!hasCreate) {
        // This file was a default file on the recorder — we need to create it
        const bootstrapFile: FileNode = {
          id: fileId,
          name: "main.ts", // Default name matching the recorder
          type: "file",
          content: "",
        };
        localFiles = [bootstrapFile];
        localActiveFileId = fileId;
        localEditorContent = "";
        setFiles([bootstrapFile]);
        setActiveFileId(fileId);
        setEditorContent("");
        // Give React a tick to render the editor
        await new Promise(r => setTimeout(r, 100));
      }
    }

    for (let i = 0; i < recording.length; i++) {
      const entry = recording[i];
      const prevEntry = recording[i - 1];

      if (prevEntry) {
        const delay = entry.t - prevEntry.t;
        await new Promise((resolve) => setTimeout(resolve, Math.min(delay, 500)));
      }

      switch (entry.type) {
        case "CREATE": {
          const newFile: FileNode = { ...entry.file };
          localFiles = [...localFiles, newFile];
          localActiveFileId = newFile.id;
          localEditorContent = newFile.content || "";
          setFiles([...localFiles]);
          setActiveFileId(newFile.id);
          setEditorContent(newFile.content || "");
          // Wait for editor to mount for new file
          await new Promise(r => setTimeout(r, 100));
          break;
        }

        case "DELETE": {
          localFiles = localFiles.filter(f => f.id !== entry.id);
          if (localActiveFileId === entry.id) {
            localActiveFileId = localFiles[0]?.id || "";
            localEditorContent = localFiles[0]?.content || "";
          }
          setFiles([...localFiles]);
          setActiveFileId(localActiveFileId);
          setEditorContent(localEditorContent);
          break;
        }

        case "SELECT": {
          localActiveFileId = entry.id;
          const selectedFile = localFiles.find(f => f.id === entry.id);
          localEditorContent = selectedFile?.content || "";
          setActiveFileId(entry.id);
          setEditorContent(localEditorContent);
          // Wait for editor to switch
          await new Promise(r => setTimeout(r, 100));
          break;
        }

        case "EDIT": {
          // Only apply edits via the model if this is the active file
          if (entry.fileId === localActiveFileId && editorRef.current) {
            const model = editorRef.current.getModel();
            if (model && entry.changes) {
              model.pushEditOperations(
                [],
                entry.changes.map((change: any) => ({
                  range: change.range,
                  text: change.text,
                  forceMoveMarkers: true,
                })),
                () => null
              );
              localEditorContent = model.getValue();
              // Update local files array with new content
              localFiles = localFiles.map(f =>
                f.id === entry.fileId ? { ...f, content: localEditorContent } : f
              );
              setEditorContent(localEditorContent);
              setFiles([...localFiles]);
            }
          }
          break;
        }
      }
    }

    setIsPlaying(false);
  };

  return (
    <div className="h-screen w-full flex flex-col bg-[#1e1e1e] text-white overflow-hidden">
      {/* Header */}
      <div className="h-14 border-b border-white/5 flex justify-between items-center px-6 bg-[#252526] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center shadow-lg shadow-green-900/40">
            <Play size={18} fill="white" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight">Replay Session</h1>
        </div>
        <div className="flex gap-4 items-center">
          <span className="text-xs font-mono text-white/40 uppercase tracking-widest">
            {recording.length} Events Loaded
          </span>
          <button
            onClick={startReplay}
            disabled={isPlaying || recording.length === 0}
            className="bg-green-600 text-white px-6 py-1.5 rounded-md text-sm font-bold hover:bg-green-500 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
          >
            {isPlaying ? <><Loader2 size={16} className="animate-spin" /> Replaying...</> : "Start Replay"}
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 border-r border-white/5 bg-[#181818] flex flex-col shrink-0">
          <div className="p-4 flex justify-between items-center border-b border-white/5">
            <span className="text-xs font-bold text-white/40 uppercase tracking-widest">Replay Explorer</span>
          </div>
          <div className="flex-1 overflow-y-auto py-2">
            {files.map(file => (
              <div
                key={file.id}
                className={`flex items-center gap-2 px-4 py-2 transition-colors ${
                  activeFileId === file.id ? "bg-white/10 text-white" : "text-white/30"
                }`}
              >
                <FileCode size={14} className={activeFileId === file.id ? "text-blue-400" : "text-white/20"} />
                <span className="text-sm truncate font-medium">{file.name}</span>
              </div>
            ))}
            {files.length === 0 && !isPlaying && (
              <div className="px-4 py-8 text-center text-xs text-white/10">
                Click Start Replay to see files
              </div>
            )}
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 relative bg-[#1e1e1e]">
          {activeFile ? (
            <Editor
              height="100%"
              theme="vs-dark"
              path={activeFile.name}
              defaultLanguage="typescript"
              value={editorContent}
              onMount={handleEditorDidMount}
              options={{
                minimap: { enabled: false },
                fontSize: 15,
                lineNumbers: "on",
                readOnly: true,
                domReadOnly: true,
                padding: { top: 20 },
                automaticLayout: true,
                fontFamily: "var(--font-geist-mono)",
              }}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-white/20 select-none text-sm">
              {isPlaying ? "Setting up..." : "Click Start Replay to begin"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReplayPage;
