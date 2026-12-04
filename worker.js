const ALLOWED_ORIGIN = "https://sumitrayadav8790-spec.github.io";

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (origin !== ALLOWED_ORIGIN) {
      return Response.json({ error: "Origin not allowed." }, { status: 403, headers });
    }

    if (request.method !== "POST") {
      return Response.json({ error: "Use POST to ask the tutor a question." }, { status: 405, headers });
    }

    if (!env.GEMINI_API_KEY) {
      return Response.json({ error: "The tutor service is missing its private API key." }, { status: 503, headers });
    }

    try {
      const body = await request.json();
      const question = typeof body.question === "string" ? body.question.trim() : "";

      if (!question) {
        return Response.json({ error: "Please enter a question." }, { status: 400, headers });
      }
      if (question.length > 4000) {
        return Response.json({ error: "Please keep your question under 4,000 characters." }, { status: 413, headers });
      }

      const apiResponse = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: "You are Learnix, a patient school study tutor. Help students understand school subjects such as mathematics, science, English, history and geography. Explain in clear, age-appropriate language. For maths and science, show steps and explain why each step works. If the question is ambiguous, ask a short clarifying question. Do not pretend to know facts you are unsure about; say when you are uncertain. Encourage learning and understanding rather than simply copying answers. Do not ask for personal information."
              }]
            },
            contents: [{ role: "user", parts: [{ text: question }] }],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 1200
            }
          })
        }
      );

      const result = await apiResponse.json();
      if (!apiResponse.ok) {
        return Response.json(
          { error: result.error?.message || "The AI service returned an error." },
          { status: 502, headers }
        );
      }

      const answer = result.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n")
        .trim();

      if (!answer) {
        return Response.json({ error: "The AI service returned an empty answer. Please try again." }, { status: 502, headers });
      }

      return Response.json({ answer }, { headers });
    } catch (error) {
      return Response.json({ error: "Unable to process the question. Please try again." }, { status: 500, headers });
    }
  }
};
