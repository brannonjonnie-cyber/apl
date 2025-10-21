import { type NextRequest, NextResponse } from "next/server"

function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")
  const realIP = request.headers.get("x-real-ip")
  const cfConnectingIP = request.headers.get("cf-connecting-ip")

  if (forwarded) {
    return forwarded.split(",")[0].trim()
  }
  if (realIP) {
    return realIP
  }
  if (cfConnectingIP) {
    return cfConnectingIP
  }

  return "Unknown"
}

async function getLocationFromIP(ip: string) {
  try {
    // Only try to get location if we have a valid IP
    if (ip === "Unknown" || ip === "127.0.0.1" || ip.startsWith("192.168.")) {
      return { city: "Unknown", country: "Unknown" }
    }

    const response = await fetch(`https://ipapi.co/${ip}/json/`, {
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    })

    if (!response.ok) {
      return { city: "Unknown", country: "Unknown" }
    }

    const data = await response.json()
    return {
      city: data.city || "Unknown",
      country: data.country_name || "Unknown",
    }
  } catch (error) {
    console.error("Error fetching location:", error)
    return { city: "Unknown", country: "Unknown" }
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIP(request)
    const location = await getLocationFromIP(ip)

    const botToken = process.env.TELEGRAM_BOT_TOKEN
    const chatId = process.env.TELEGRAM_CHAT_ID

    if (!botToken || !chatId) {
      return NextResponse.json({ error: "Telegram configuration missing" }, { status: 500 })
    }

    const message = `👤 <b>New Visitor</b>

<b>IP Address:</b> <code>${ip}</code>
<b>City:</b> ${location.city}
<b>Country:</b> ${location.country}
<b>Time:</b> ${new Date().toLocaleString()}`

    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
      }),
    })

    if (!response.ok) {
      throw new Error("Failed to send message to Telegram")
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error sending to Telegram:", error)
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 })
  }
}
