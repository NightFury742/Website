import type { APIRoute } from 'astro'
import { getAllShortUrls } from '../../lib/urlShortener'

export const GET: APIRoute = async ({ request }) => {
  try {
    const urls = await getAllShortUrls()

    return new Response(JSON.stringify({ success: true, urls }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Error fetching URLs:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      },
    )
  }
}

