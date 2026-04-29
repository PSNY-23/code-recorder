'use server'

import fs from 'fs/promises'
import path from 'path'

export async function getRecording() {
  try {
    const filePath = path.join(process.cwd(), 'recordings', 'recording.json')
    const data = await fs.readFile(filePath, 'utf-8')
    return { success: true, data: JSON.parse(data) }
  } catch (error) {
    console.error('Failed to read recording:', error)
    return { success: false, error: String(error) }
  }
}

export async function saveRecording(data: any) {
  try {
    const dirPath = path.join(process.cwd(), 'recordings')
    
    // Ensure directory exists
    try {
      await fs.access(dirPath)
    } catch {
      await fs.mkdir(dirPath, { recursive: true })
    }

    const filename = `recording.json`
    const filePath = path.join(dirPath, filename)
    
    await fs.writeFile(filePath, JSON.stringify(data, null, 2))
    
    console.log(`Saved recording to ${filePath}`)
    return { success: true, path: filePath, filename }
  } catch (error) {
    console.error('Failed to save recording:', error)
    return { success: false, error: String(error) }
  }
}
