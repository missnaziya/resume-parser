// resumeParser.js
require('dotenv').config(); // Load .env variables
const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const textract = require('textract');
const express = require('express');
const multer = require('multer');
const cors = require('cors');

const app = express();
// const port = 5000;
app.use(cors());
const port = process.env.PORT || 5000;
const baseUrl = process.env.BASE_URL || `http://localhost:${port}`;


// ✅ Multer storage setup to preserve file extension
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

// ✅ Multer file filter for allowed formats
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.pdf', '.docx', '.doc', '.txt'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only .pdf, .docx, .doc, .txt formats are allowed!'));
    }
  }
});

const extractText = async (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  console.log("Trying to parse:", filePath, "as", ext);

  if (ext === '.pdf') {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    console.log("pdf", data);
    
    return data.text;
  } else if (ext === '.docx') {
    const result = await mammoth.extractRawText({ path: filePath });
    console.log("docs", result.value);

    return result.value;
  } else if (ext === '.doc' || ext === '.txt' || ext === '.rtf') {
    return new Promise((resolve, reject) => {
      textract.fromFileWithPath(filePath, (error, text) => {
        if (error) reject(error);
        else resolve(text);
      });
    });
  } else {
    throw new Error("Unsupported file type: " + ext);
  }
};

const countryList = [
  "Afghanistan", "Albania", "Algeria", "American Samoa", "Andorra", "Angola", "Anguilla",
  "Antarctica", "Antigua and Barbuda", "Argentina", "Armenia", "Aruba", "Australia", "Austria",
  "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize",
  "Benin", "Bermuda", "Bhutan", "Bolivia", "Bosnia and Herzegowina", "Botswana", "Bouvet Island",
  "Brazil", "British Indian Ocean Territory", "Brunei Darussalam", "Bulgaria", "Burkina Faso",
  "Burundi", "Cambodia", "Cameroon", "Canada", "Cape Verde", "Cayman Islands",
  "Central African Republic", "Chad", "Chile", "China, People's republic of", "Christmas Island",
  "Cocos (Keeling) Islands", "Colombia", "Comoros", "Congo", "Congo, the Democratic Republic of the",
  "Cook Islands", "Costa Rica", "Cote d'Ivoire", "Croatia (Hrvatska)", "Cuba", "Cyprus",
  "Czech Republic", "Denmark", "Djibouti", "Dominica", "Dominican Republic", "East Timor",
  "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Ethiopia",
  "Falkland Islands (Malvinas)", "Faroe Islands", "Fiji", "Finland", "France", "France Metropolitan",
  "French Guiana", "French Polynesia", "French Southern Territories", "Gabon", "Gambia", "Georgia",
  "Germany", "Ghana", "Gibraltar", "Greece", "Greenland", "Grenada", "Guadeloupe", "Guam",
  "Guatemala", "Guinea", "Guinea-Bissau", "Guyana", "Haiti", "Heard and Mc Donald Islands",
  "Holy See (Vatican City State)", "Honduras", "Hong Kong", "Hungary", "Iceland", "India",
  "Indonesia", "Iran (Islamic Republic of)", "Iraq", "Ireland", "Israel", "Italy", "Jamaica",
  "Japan", "Jordan", "Kazakhstan", "Kenya", "Kiribati", "Korea, Democratic People's Republic of",
  "Korea, Republic of", "Kosovo", "Kuwait", "Kyrgyzstan", "Lao, People's Democratic Republic",
  "Latvia", "Lebanon", "Lesotho", "Liberia", "Libyan Arab Jamahiriya", "Liechtenstein", "Lithuania",
  "Luxembourg", "Macau", "Macedonia, The Former Yugoslav Republic of", "Madagascar", "Malawi",
  "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Martinique", "Mauritania",
  "Mauritius", "Mayotte", "Mexico", "Micronesia, Federated States of", "Moldova, Republic of",
  "Monaco", "Mongolia", "Montserrat", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru",
  "Nepal", "Netherlands", "Netherlands Antilles", "New Caledonia", "New Zealand", "Nicaragua",
  "Niger", "Nigeria", "Niue", "Norfolk Island", "Northern Mariana Islands", "Norway", "Oman",
  "Pakistan", "Palau", "Panama", "Papua New Guinea", "Paraguay", "Palestine", "Peru", "Philippines",
  "Pitcairn", "Poland", "Portugal", "Puerto Rico", "Qatar", "Reunion", "Romania",
  "Russian Federation", "Rwanda", "Saint Kitts and Nevis", "Saint Lucia",
  "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe",
  "Saudi Arabia", "Senegal", "Seychelles", "Sierra Leone", "Singapore", "Slovakia (Slovak Republic)",
  "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Georgia and the South Sandwich Islands",
  "Spain", "Sri Lanka", "St. Helena", "St. Pierre and Miquelon", "Sudan", "Suriname",
  "Svalbard and Jan Mayen Islands", "Swaziland", "Sweden", "Switzerland", "Syrian Arab Republic",
  "Taiwan", "Tajikistan", "Tanzania, United Republic of", "Thailand", "Tibet", "Togo", "Tokelau",
  "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Turks and Caicos Islands",
  "Tuvalu", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States",
  "United States Minor Outlying Islands", "Uruguay", "Uzbekistan", "Vanuatu", "Venezuela", "Vietnam",
  "Virgin Islands (British)", "Virgin Islands (U.S.)", "Wallis and Futuna Islands", "Western Sahara",
  "Yemen", "Yugoslavia", "Zambia", "Zimbabwe"
];
function extractAddress(text) {
  const resumeActionWords = ['developed', 'created', 'transformed', 'loaded', 'engineered', 'designed', 'worked', 'maintained', 'setup', 'configured'];
  const trimMarkers = ['E:', 'Email', 'T:', 'Tel:', 'Mobile', 'Experience', 'Summary', 'Profile'];

  // ✅ Step 1: Focus on first 1000 chars (where addresses usually appear)
  const headText = text.slice(0, 1000);
  const candidates = headText
    .split(/[.\n]/) // break into sentences/lines
    .map(line => line.trim())
    .filter(line =>
      line.length >= 15 &&
      line.length <= 150 &&
      /\d/.test(line) &&           // must contain a number (street number, zip etc.)
      line.includes(',') &&        // must have commas (multiple parts)
      !resumeActionWords.some(w => line.toLowerCase().includes(w)) // avoid sentences
    );

  for (let line of candidates) {
    // Trim if there's extra contact info
    for (const marker of trimMarkers) {
      const idx = line.indexOf(marker);
      if (idx !== -1) {
        line = line.slice(0, idx).trim();
        break;
      }
    }

    // Return first valid candidate
    if (line.split(',').length >= 3) return line;
  }

  // Fallback regex
  const fallback = text.match(/\d{1,5}\s[\w\s]{5,40},\s*[\w\s]{2,30},?\s*[\w\s]{2,30},?\s*\d{4,7}/);
  if (fallback && fallback[0].length < 150) return fallback[0];

  return '';
}

function extractCompanies(text) {
  const lines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
const dateRegex = /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s*\d{4}\s*(?:to|till|until|upto|–|-|—)\s*(Present|PRESENT|Current|Now|\d{4})/i;


  const ignorePatterns = [
    /professional experience/i,
    /employment history/i,
    /responsibilities/i,
    /technologies used/i,
    /project/i,
    /role:/i,
    /environment/i
  ];

  const companyCandidates = new Set();

  for (let i = 0; i < lines.length; i++) {
    if (dateRegex.test(lines[i])) {
    console.log('Date Line Match:', lines[i]); // Debugging
      let companyLine = '';
      let rawLine = lines[i];

      // Check 1 line above for "Client:" or "Company:"
      const prevLine1 = lines[i - 1] || '';
      const prevLine2 = lines[i - 2] || '';

      if (/client:/i.test(prevLine1)) {
        companyLine = prevLine1.replace(/client:/i, '').split(',')[0].trim();
      } else if (/company:/i.test(prevLine1)) {
        companyLine = prevLine1.replace(/company:/i, '').split(',')[0].trim();
      }

      // Check current line for company + date format
      else if (/^[A-Za-z0-9 &()\-.,]+,\s?[A-Za-z]{2,}/.test(rawLine)) {
        companyLine = rawLine.split(',')[0].trim();
      }

      // Fallback: check 1-2 lines above (skip headers/responsibilities)
      else {
        const candidates = [prevLine1, prevLine2];
        for (const candidate of candidates) {
          if (
            candidate &&
            candidate.length <= 80 &&
            /^[A-Za-z0-9 &().\-]+$/.test(candidate) &&
            !ignorePatterns.some(p => p.test(candidate))
          ) {
            companyLine = candidate.split(',')[0].trim();
            break;
          }
        }
      }

      // Final validation
      if (
        companyLine &&
        companyLine.length >= 2 &&
        companyLine.length <= 80 &&
        !ignorePatterns.some(p => p.test(companyLine))
      ) {
        companyCandidates.add(companyLine);
      }
    }
  }

  const companies = Array.from(companyCandidates);

  if (companies.length === 0) {
  // Try guessing companies from known keywords even if no date range was detected
  const companyHints = lines.filter(line =>
    /(company|client)\s*:/i.test(line)
  );

  if (companyHints.length) {
    companies.push(
      companyHints[0].replace(/(company|client)\s*:/i, '').split(',')[0].trim()
    );
  }
}


  return {
    currentCompany: companies[0] || '',
    previousCompany: companies[1] || ''
  };
}




function extractNameAndJobTitle(text) {
  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  const emailRegex = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
  const phoneRegex = /(\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;
  const jobTitleKeywords = [
    "Engineer", "Developer", "Manager", "Consultant", "Analyst", "Designer", "Architect", "Administrator",
    "Scientist", "Specialist", "Coordinator", "Lead", "SDET", "QA", "Tester", "Executive"
  ];

const isValidName = (str) => {
  return !str.match(/\d{10}|\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/) && !str.includes('@');
};

const name = isValidName(lines[0]) ? lines[0] : "";

  let jobTitle = "";

  // Only check second and third line for possible job title
  for (let i = 1; i <= 2 && i < lines.length; i++) {
    const line = lines[i];

    if (!emailRegex.test(line) && !phoneRegex.test(line)) {
      const hasJobKeyword = jobTitleKeywords.some(keyword =>
        line.toLowerCase().includes(keyword.toLowerCase())
      );

      if (hasJobKeyword) {
        jobTitle = line;
        break;
      }
    }
  }

  return { name, jobTitle };
}

function extractName(lines) {
  for (let i = 0; i < 5 && i < lines.length; i++) {
    const line = lines[i];
    if (
      /^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+$/.test(line) && // Looks like "Chris Adams"
      !line.match(/\d{2,}/) &&                         // Not full of digits
      !line.includes('@')                              // Not email
    ) {
      return line;
    }
  }
  return "";
}



function extractPhone(text) {
const matches = text.match(/\+?\d[\d\s().-]{7,20}/g);
if (!matches) return '';
// Choose the longest valid looking number
const valid = matches.map(n => n.trim()).filter(n => n.replace(/\D/g, '').length >= 10);
return valid.length ? valid[0] : '';
}
const extractInfo = (text) => {
const phone = extractPhone(text);
const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
const name = extractName(lines);
  const email = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0];
  // const phone = text.match(/(?:\+?\d{1,3})?[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/)?.[0];
  const address = extractAddress(text);
  // const address = text.match(/\d{1,5}\s\w+(?:\s\w+){1,5},?\s\w+(?:,\s\w+)?/)?.[0];
  // const country = text.match(/(USA|India|Canada|UK|Australia|Germany|France|Singapore)/i)?.[0];
  const escapedCountries = countryList.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const countryRegex = new RegExp(`\\b(${escapedCountries.join('|')})\\b`, 'i');
  const country = text.match(countryRegex)?.[0];
  
const education = text.match(/(Bachelor's|Bachelor of|Bachelors in|Master's|Master of|Masters in|B\.Sc|M\.Sc|MBA|PhD|BTech|BSc|MTech|B\.S\.|M\.S\.|A\.A\.)[^\n\r]*/gi);

  const experience = text.match(/\d+\+?\s?(years|yrs)/i)?.[0];

 let workYearLines = [];

// Match any of the target section headers, case-insensitive
const sectionRegex = /(Professional Experience|Experience|EMPLOYMENT|employment history|professional experience|professional|Working Experience|)[:\s]*([\s\S]*?)(?=(education|skills|projects|certifications|summary|technical skills|$))/i;
// const sectionRegex = /(Professional Experience|Experience|EMPLOYMENT|employment history|professional experience|professional|Working Experience)[:\s]*([\s\S]*?)(?=(education|skills|projects|certifications|summary|technical skills|$))/;


const match = text.match(sectionRegex);

if (match && match[2]) {
  const lines = match[2].split('\n');

  // Match date intervals only (month/year - month/year or present)
  // const intervalRegex = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)?\.?\s?(19|20)\d{2}\b\s*[-–to]+\s*(?:present|current|till\s?-?now|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)?\.?\s?(19|20)?\d{2})\b/i;
const intervalRegex = /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[.]?\s?(19|20)?\d{2}\s?[-–to]+\s?(?:present|current|till\s?-?now|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[.]?\s?(19|20)?\d{2})/i;

  workYearLines = lines
    .map(line => line.trim())
    .filter(line => intervalRegex.test(line));
}


const {  jobTitle } = extractNameAndJobTitle(text);
  // const name = text.match(/([A-Z][a-z]+ [A-Z][a-z]+)/)?.[0];
  // const jobTitle = text.match(/(Software Engineer|Manager|Developer|Analyst|Designer|Consultant)/i)?.[0];
  // const currentCompany = text.match(/(?<=at\s)([A-Z][a-zA-Z\s&]+)(?=\s|\.|,)/)?.[0];
// const experience = text.match(/(\d+\+?\s?(years|yrs))(?=\s(of\s)?experience)/i)?.[0];

  const { currentCompany, previousCompany } = extractCompanies(text);
  console.log('currentCompany, previousCompany ', currentCompany, previousCompany );
  

  return {
    name: name || '', 
    email: email || '',
    number: phone || '',
    address: address || '',
    country: country || '',
    current_company: workYearLines[0] || '',
    previous_company: workYearLines[1] || '',
    // current_company: currentCompany || '',
    // previous_company: previousCompany || '',
    education: education || '',
    job_title: jobTitle || workYearLines[0]?.slice(0,20),
    experience: experience || '',
    workYearLines
  };
};

app.post('/upload', upload.single('resume'), async (req, res) => {
  try {
    const filePath = req.file.path;
    const text = await extractText(filePath);
    const info = extractInfo(text);
    fs.unlinkSync(filePath); // delete uploaded file
    res.json(info);
  } catch (error) {
    console.error('Error parsing resume:', error);
    res.status(500).json({ error: 'Failed to parse resume' });
  }
});



app.listen(port, () => {
  console.log(`Server running at ${baseUrl}`);
});