import type { APIRoute } from 'astro'
import { createShortUrl } from '../../lib/urlShortener'

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json()
    const { slug, originalUrl } = body

    if (!slug || !originalUrl) {
      return new Response(
        JSON.stringify({ error: 'slug and originalUrl are required' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        },
      )
    }

    // Validate URL format
    try {
      new URL(originalUrl)
    } catch {
      return new Response(
        JSON.stringify({ error: 'originalUrl must be a valid URL' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        },
      )
    }

    await createShortUrl(slug, originalUrl, 'manual')

    return new Response(
      JSON.stringify({
        success: true,
        slug,
        originalUrl,
        shortUrl: `${new URL(request.url).origin}/${slug}`,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      },
    )
  } catch (error) {
    console.error('Error creating short URL:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      },
    )
  }
}

