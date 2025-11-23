import { getDatabase } from './mongodb'

export interface ShortUrl {
  slug: string
  originalUrl: string
  type: 'project' | 'manual'
  projectSlug?: string
  createdAt: Date
  clickCount: number
}

export async function createShortUrl(
  slug: string,
  originalUrl: string,
  type: 'project' | 'manual',
  projectSlug?: string,
): Promise<void> {
  const db = await getDatabase()
  const collection = db.collection<ShortUrl>('shortUrls')

  await collection.updateOne(
    { slug },
    {
      $set: {
        slug,
        originalUrl,
        type,
        projectSlug: projectSlug || undefined,
        createdAt: new Date(),
      },
      $setOnInsert: {
        clickCount: 0,
      },
    },
    { upsert: true },
  )
}

export async function getShortUrl(slug: string): Promise<ShortUrl | null> {
  const db = await getDatabase()
  const collection = db.collection<ShortUrl>('shortUrls')

  const result = await collection.findOne({ slug })
  return result
}

export async function deleteShortUrl(slug: string): Promise<boolean> {
  const db = await getDatabase()
  const collection = db.collection<ShortUrl>('shortUrls')

  const result = await collection.deleteOne({ slug })
  return result.deletedCount > 0
}

export async function getAllShortUrls(): Promise<ShortUrl[]> {
  const db = await getDatabase()
  const collection = db.collection<ShortUrl>('shortUrls')

  const results = await collection.find({}).sort({ createdAt: -1 }).toArray()
  return results
}

export async function incrementClickCount(slug: string): Promise<void> {
  const db = await getDatabase()
  const collection = db.collection<ShortUrl>('shortUrls')

  await collection.updateOne({ slug }, { $inc: { clickCount: 1 } })
}

interface ProjectEntry {
  id: string
  data: {
    draft?: boolean
  }
}

export async function syncProjectUrls(
  projects: ProjectEntry[],
  siteUrl: string,
): Promise<void> {
  const db = await getDatabase()
  const collection = db.collection<ShortUrl>('shortUrls')

  // Get all existing project URLs to track what should be removed
  const existingProjects = await collection
    .find({ type: 'project' })
    .toArray()
  const existingProjectSlugs = new Set(existingProjects.map((p) => p.projectSlug))

  // Sync each published project
  for (const project of projects) {
    if (project.data.draft) continue

    const projectSlug = project.id
    const slug = projectSlug // Use project filename as slug
    const originalUrl = `${siteUrl}/projects/${projectSlug}`

    await collection.updateOne(
      { slug },
      {
        $set: {
          slug,
          originalUrl,
          type: 'project' as const,
          projectSlug,
          createdAt: new Date(),
        },
        $setOnInsert: {
          clickCount: 0,
        },
      },
      { upsert: true },
    )

    existingProjectSlugs.delete(projectSlug)
  }

  // Remove projects that no longer exist or are now drafts
  if (existingProjectSlugs.size > 0) {
    await collection.deleteMany({
      type: 'project',
      projectSlug: { $in: Array.from(existingProjectSlugs) },
    })
  }
}

export async function syncManualUrls(
  manualUrls: Record<string, string>,
): Promise<void> {
  const db = await getDatabase()
  const collection = db.collection<ShortUrl>('shortUrls')

  // Get all existing manual URLs to track what should be removed
  const existingManual = await collection.find({ type: 'manual' }).toArray()
  const existingManualSlugs = new Set(existingManual.map((m) => m.slug))
  const newManualSlugs = new Set(Object.keys(manualUrls))

  // Sync each manual URL
  for (const [slug, originalUrl] of Object.entries(manualUrls)) {
    await collection.updateOne(
      { slug },
      {
        $set: {
          slug,
          originalUrl,
          type: 'manual' as const,
          createdAt: new Date(),
        },
        $setOnInsert: {
          clickCount: 0,
        },
      },
      { upsert: true },
    )

    existingManualSlugs.delete(slug)
  }

  // Remove manual URLs that are no longer in the config file
  if (existingManualSlugs.size > 0) {
    await collection.deleteMany({
      type: 'manual',
      slug: { $in: Array.from(existingManualSlugs) },
    })
  }
}

