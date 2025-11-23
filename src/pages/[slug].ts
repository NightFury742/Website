import type { APIRoute } from 'astro'
import { getShortUrl, incrementClickCount } from '../lib/urlShortener'

export const GET: APIRoute = async ({ params, request }) => {
  try {
    const { slug } = params

    if (!slug) {
      return new Response('Not Found', { status: 404 })
    }

    const shortUrl = await getShortUrl(slug)

    if (!shortUrl) {
      return new Response('Not Found', { status: 404 })
    }

    // Increment click count asynchronously (don't wait for it)
    incrementClickCount(slug).catch((error) => {
      console.error('Error incrementing click count:', error)
    })

    // Redirect to the original URL
    return Response.redirect(shortUrl.originalUrl, 302)
  } catch (error) {
    console.error('Error handling redirect:', error)
    return new Response('Internal Server Error', { status: 500 })
  }
}

