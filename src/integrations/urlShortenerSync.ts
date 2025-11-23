import type { AstroIntegration } from 'astro'
import { syncProjectUrls, syncManualUrls } from '../lib/urlShortener'
import siteConfig from '../site.config'
import { readFileSync, readdirSync, statSync } from 'fs'
import { join, extname } from 'path'

interface ProjectData {
  id: string
  data: {
    draft?: boolean
  }
}

function parseFrontmatter(content: string): Record<string, any> {
  const frontmatterRegex = /^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/
  const match = content.match(frontmatterRegex)
  
  if (!match) {
    return {}
  }

  const frontmatterText = match[1]
  const data: Record<string, any> = {}
  
  // Simple YAML parser for basic key-value pairs
  // This handles the draft field and other simple fields we need
  const lines = frontmatterText.split('\n')
  for (const line of lines) {
    // Skip comments and empty lines
    const trimmedLine = line.trim()
    if (!trimmedLine || trimmedLine.startsWith('#')) continue
    
    const colonIndex = trimmedLine.indexOf(':')
    if (colonIndex === -1) continue
    
    const key = trimmedLine.slice(0, colonIndex).trim()
    let value = trimmedLine.slice(colonIndex + 1).trim()
    
    // Remove inline comments (everything after #)
    const commentIndex = value.indexOf('#')
    if (commentIndex !== -1) {
      value = value.slice(0, commentIndex).trim()
    }
    
    // Remove quotes if present
    if ((value.startsWith('"') && value.endsWith('"')) || 
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    
    // Handle boolean values
    if (value === 'true') {
      data[key] = true
    } else if (value === 'false') {
      data[key] = false
    } else {
      data[key] = value
    }
  }
  
  return data
}

function getProjectFiles(projectsDir: string): ProjectData[] {
  const projects: ProjectData[] = []
  
  function traverseDir(dir: string, basePath: string = '') {
    const entries = readdirSync(dir)
    
    for (const entry of entries) {
      const fullPath = join(dir, entry)
      const stat = statSync(fullPath)
      
      if (stat.isDirectory()) {
        traverseDir(fullPath, join(basePath, entry))
      } else if (stat.isFile() && (extname(entry) === '.md' || extname(entry) === '.mdx')) {
        const content = readFileSync(fullPath, 'utf-8')
        const frontmatter = parseFrontmatter(content)
        
        // Skip if draft is true
        if (frontmatter.draft === true) {
          continue
        }
        
        // Get the slug from the file path
        const relativePath = join(basePath, entry.replace(/\.(md|mdx)$/, ''))
        const slug = relativePath.replace(/\\/g, '/') // Normalize path separators
        
        projects.push({
          id: slug,
          data: frontmatter,
        })
      }
    }
  }
  
  traverseDir(projectsDir)
  return projects
}

export function urlShortenerSync(): AstroIntegration {
  return {
    name: 'url-shortener-sync',
    hooks: {
      'astro:build:done': async () => {
        try {
          console.log('🔄 Syncing URL shortener...')

          // Load manual URLs from config file
          const shortUrlsPath = join(process.cwd(), 'src', 'data', 'shortUrls.json')
          const shortUrlsConfig = JSON.parse(
            readFileSync(shortUrlsPath, 'utf-8'),
          ) as Record<string, string>

          // Read project files directly from filesystem
          const projectsDir = join(process.cwd(), 'src', 'content', 'projects')
          const allProjects = getProjectFiles(projectsDir)

          // Sync project URLs
          await syncProjectUrls(allProjects, siteConfig.site)

          // Sync manual URLs from config file
          await syncManualUrls(shortUrlsConfig)

          console.log('✅ URL shortener sync completed')
        } catch (error) {
          console.error('❌ Error syncing URL shortener:', error)
          // Don't throw - allow build to continue even if sync fails
        }
      },
    },
  }
}

