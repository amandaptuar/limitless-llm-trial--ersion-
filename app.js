require('dotenv').config();
const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const cors = require('cors');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors()); // Allow requests from React frontend
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.set('view engine', 'ejs');

// Ensure public/pdfs directory exists
const pdfDir = path.join(__dirname, 'public', 'pdfs');
if (!fs.existsSync(pdfDir)) {
  fs.mkdirSync(pdfDir, { recursive: true });
}

// Routes
app.get('/', (req, res) => {
  res.render('index');
});

// Original /submit route (if still needed)
app.post('/submit', async (req, res) => {
  // ... original submit logic ...
  res.status(501).send("Use /api/analyze instead.");
});

// New API Route for React Frontend
app.post('/api/analyze', async (req, res) => {
  try {
    const { email, username, data } = req.body;
    
    // Construct Prompt tailored to the new 0-112 scoring system
    const prompt = `
You are an expert cognitive health analyst and wellness coach. 
Analyze the following user data (which contains answers to a cognitive assessment where each question is scored 0-4, with a total score of 0-112).
Generate a detailed cognitive health report. 
Return the report STRICTLY as a JSON object with the structure shown below. 
Do not include any Markdown wrapping like \`\`\`json or \`\`\`.

User Data:
${JSON.stringify(data, null, 2)}

Required JSON Structure:
{
  "overallScore": {
    "score": "A number between 0 and 100 (convert the 0-112 score appropriately)",
    "ratingLevel": "Excellent (0-20), Good (21-40), Moderate (41-60), High Risk (61-80), Critical (81-112)"
  },
  "keyInsights": [
    "Insight 1 (e.g., Focus Issues -> Productivity recommendations)",
    "Insight 2 (e.g., Memory Issues -> Brain training suggestions)",
    "Insight 3 (e.g., Emotional Stress -> Wellness & mindfulness plan)"
  ],
  "riskIndicators": {
    "stressOverload": "High/Medium/Low with brief explanation",
    "burnoutProbability": "High/Medium/Low with brief explanation",
    "cognitiveFatigue": "High/Medium/Low with brief explanation"
  },
  "personalizedRecommendations": [
    "Daily habit recommendation",
    "Sleep improvement recommendation",
    "Focus technique recommendation",
    "Stress management recommendation"
  ],
  "improvementPlan": {
    "day7": ["Action 1", "Action 2"],
    "day30": ["Action 1", "Action 2"]
  },
  "chartData": [
    { "subject": "Focus", "A": "0-100 number", "fullMark": 100 },
    { "subject": "Memory", "A": "0-100 number", "fullMark": 100 },
    { "subject": "Clarity", "A": "0-100 number", "fullMark": 100 },
    { "subject": "Emotion", "A": "0-100 number", "fullMark": 100 },
    { "subject": "Stress", "A": "0-100 number", "fullMark": 100 },
    { "subject": "Sleep", "A": "0-100 number", "fullMark": 100 },
    { "subject": "Productivity", "A": "0-100 number", "fullMark": 100 }
  ]
}
`;

    // Function to handle API call
    async function generateReport(promptText) {
      const apiKey = process.env.GEMINI_API_KEY || "AIzaSyCEb-b71vP8_LNbA6JgmxBQYhKDS_bKxcc";
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY environment variable is not set.");
      }
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ 
        model: "gemini-2.5-flash",
        generationConfig: { responseMimeType: "application/json" }
      });
      return await model.generateContent(promptText);
    }
    
    // Call Gemini API
    const result = await generateReport(prompt);
    const response = await result.response;
    let text = response.text();
    
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    let reportData;
    try {
      const startIndex = text.indexOf('{');
      const endIndex = text.lastIndexOf('}');
      if (startIndex !== -1 && endIndex !== -1) {
        text = text.substring(startIndex, endIndex + 1);
      }
      reportData = JSON.parse(text);
    } catch (parseError) {
      console.error("Failed to parse JSON response. Raw text:", text);
      throw new Error("Invalid JSON response from AI model.");
    }

    // Generate PDF
    const pdfFileName = `report_${Date.now()}.pdf`;
    const pdfPath = path.join(pdfDir, pdfFileName);
    const doc = new PDFDocument({ margin: 50 });
    
    doc.pipe(fs.createWriteStream(pdfPath));
    
    // PDF Content
    doc.fontSize(24).fillColor('#0F172A').text('Limitless Cognitive Report', { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).fillColor('#64748b').text(`Prepared for: ${username || email || 'User'}`, { align: 'center' });
    doc.moveDown(2);
    
    doc.fontSize(18).fillColor('#F59E0B').text('Cognitive Score');
    doc.fontSize(14).fillColor('#0F172A').text(`${reportData.overallScore.score} / 100 (${reportData.overallScore.ratingLevel})`);
    doc.moveDown();
    
    doc.fontSize(18).fillColor('#F59E0B').text('Key Insights');
    reportData.keyInsights.forEach(insight => {
      doc.fontSize(12).fillColor('#475569').text(`• ${insight}`);
    });
    doc.moveDown();
    
    doc.fontSize(18).fillColor('#F59E0B').text('Risk Indicators');
    doc.fontSize(12).fillColor('#475569').text(`Stress Overload: ${reportData.riskIndicators.stressOverload}`);
    doc.text(`Burnout Probability: ${reportData.riskIndicators.burnoutProbability}`);
    doc.text(`Cognitive Fatigue: ${reportData.riskIndicators.cognitiveFatigue}`);
    doc.moveDown();
    
    doc.fontSize(18).fillColor('#F59E0B').text('Recommendations');
    reportData.personalizedRecommendations.forEach(rec => {
      doc.fontSize(12).fillColor('#475569').text(`• ${rec}`);
    });
    doc.moveDown();
    
    doc.end();

    const pdfUrl = `http://localhost:3000/pdfs/${pdfFileName}`;

    res.json({ report: reportData, pdfUrl });

  } catch (error) {
    console.error("Error analyzing data:", error);
    console.log("Falling back to mock data for testing purposes...");
    
    // Fallback Mock Data so the Dashboard can be tested even if the API key fails
    const mockReportData = {
      overallScore: { score: "65", ratingLevel: "Moderate (41-60)" },
      keyInsights: [
        "Focus and concentration need improvement.",
        "Sleep quality is affecting daily productivity.",
        "Stress levels are slightly elevated."
      ],
      riskIndicators: {
        stressOverload: "Medium - Some noticeable signs of stress.",
        burnoutProbability: "Low - Currently managing reasonably well.",
        cognitiveFatigue: "Medium - Afternoon slumps reported."
      },
      personalizedRecommendations: [
        "Incorporate a 10-minute mindfulness meditation daily.",
        "Establish a stricter sleep schedule.",
        "Take short breaks using the Pomodoro technique.",
        "Increase daily hydration to 2.5L."
      ],
      improvementPlan: {
        day7: ["Start daily meditation", "Drink 1 glass of water upon waking"],
        day30: ["Consistent 8 hours of sleep", "Reduce screen time before bed"]
      },
      chartData: [
        { subject: "Focus", A: 60, fullMark: 100 },
        { subject: "Memory", A: 75, fullMark: 100 },
        { subject: "Clarity", A: 65, fullMark: 100 },
        { subject: "Emotion", A: 70, fullMark: 100 },
        { subject: "Stress", A: 55, fullMark: 100 },
        { subject: "Sleep", A: 50, fullMark: 100 },
        { subject: "Productivity", A: 60, fullMark: 100 }
      ]
    };

    // We skip PDF generation in mock mode to keep it simple, or generate a simple one
    res.json({ report: mockReportData, pdfUrl: null, note: "Mock data used due to API key error" });
  }
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
