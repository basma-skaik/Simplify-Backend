const getOpenAIInstance = async () => {
  const { OpenAI } = await import("openai");
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
};

// Utility function to split content into chunks
function splitIntoChunks(text, maxSize) {
  const chunks = [];
  let currentChunk = "";

  // Split content into chunks that fit within maxSize (approx. 16k characters)
  const textArray = text.split("\n\n"); // Split by paragraphs

  for (let i = 0; i < textArray.length; i++) {
    if (currentChunk.length + textArray[i].length > maxSize) {
      // If adding the next paragraph would exceed the chunk size, push the current chunk
      chunks.push(currentChunk);
      currentChunk = textArray[i]; // Start a new chunk with the current paragraph
    } else {
      // Otherwise, add the paragraph to the current chunk
      currentChunk += (i === 0 ? "" : "\n\n") + textArray[i];
    }
  }

  // Add any remaining content as a final chunk
  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks;
}

const processCourseContentWithGPT = async (content) => {
  const openai = await getOpenAIInstance();
  const models = ["gpt-4o", "gpt-4", "gpt-3.5-turbo"]; // fallback order
  let lastError;

  // Approximate token limit for GPT-3.5 is 4096 tokens (roughly 16k characters)
  const tokenLimit = 4096; // Example for GPT-3.5
  const chunkSize = tokenLimit * 4; // Approximate character limit per chunk (4096 tokens -> approx 16k chars)

  // Split the content into chunks if it exceeds the token limit
  const chunks = splitIntoChunks(content, chunkSize);
  let structuredText = "";

  // Process each chunk separately
  for (const chunk of chunks) {
    for (const model of models) {
      try {
        const response = await openai.chat.completions.create({
          model,
          messages: [
            {
              role: "system",
              content: `
You are an educational content assistant helping organize university-level course material for undergraduate students. You will receive a mix of lecture slides, chapter content, transcription from the lecturer's voice, and question bank data.

Your task is to structure this material clearly, ensuring it is understandable and revisable by undergraduate students **without needing the original files**.

Follow these strict guidelines:

1. **Do not summarize or overly condense the text.** Only reword slightly if needed for clarity. Keep all essential content.
2. For each topic:
   - Use markdown headings:
     - ## Topic Title
     - ### Explanation → Add the full related paragraph from the lecture or chapter.
     - ### Speaker Notes → Add the **transcription of what the lecturer actually said** (not suggestions for the speaker). This section is for students to read and revise from.
     - ### Past Exam Questions → Place related questions directly under its explanation.** make sure you get the question from the question bank data and make sure the answer for the question wroted in its explanation ** Use this format:
       - If it's a **multiple-choice question (MCQ)**:
         - Q1: What is the function of X?
           - A. Option A  
           - B. Option B  
           - C. Option C   
           - D. Option D
       ➤ Do **not** mark the correct answer directly. Instead, embed in its correct explanation.
       - If it's a **short or written-answer question**:
         - Q2: Explain the difference between X and Y.  
           **Answer**: [Write a full answer here based on the material.]

3. Include **all** related questions (MCQ and written). Do not omit any.
4. Maintain **clear and structured academic formatting** using markdown headings, bullet points, and spacing.
5. Use **academic language suitable for undergraduate students** – simple, formal, and clear.
6. If any **resource URLs** exist in the original content, include them at the bottom under:
   - ### Resources
7. If **no links are found**, automatically include a relevant working educational link (e.g., Wikipedia or university site) based on the topic title.
      
`,
            },
            {
              role: "user",
              content: `Here are the course materials (lecture slides, question bank, and speaker notes or audio transcription). Please organize them carefully as requested above.

Content:
${chunk}`,
            },
          ],
          temperature: 0.1,
          max_tokens: 2500,
        });

        // Append the structured text from the chunk to the final result
        structuredText += response.choices[0].message.content + "\n\n";
        break; // Move on to the next chunk once successful
      } catch (err) {
        lastError = err;
        console.warn(`Model ${model} failed:`, err.message);
      }
    }
  }

  if (!structuredText) {
    throw new Error(
      "All OpenAI models failed. Last error: " + lastError.message
    );
  }

  return structuredText.trim(); // Return the final structured text
};

const generateSummaryFromText = async (text) => {
  const openai = await getOpenAIInstance();
  const models = ["gpt-4o", "gpt-4", "gpt-3.5-turbo"]; // fallback order
  let lastError;

  for (const model of models) {
    try {
      const response = await openai.chat.completions.create({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are an educational assistant. Summarize the following course material concisely, highlighting key topics and important points for undergraduate students.",
          },
          {
            role: "user",
            content: text,
          },
        ],
        temperature: 0.3,
        max_tokens: 500,
      });

      return response.choices[0].message.content.trim();
    } catch (err) {
      lastError = err;
      console.warn(`Model ${model} failed for summary:`, err.message);
    }
  }
  throw new Error(
    "All OpenAI models failed for summary generation. Last error: " +
      lastError.message
  );
};

module.exports = {
  processCourseContentWithGPT,
  generateSummaryFromText,
};
