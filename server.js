import express from "express"
import puppeteer from "puppeteer-core"
import chromium from "@sparticuz/chromium"
import fs from "fs"

const app = express()

app.use(express.json({ limit: "10mb" }))

app.post("/generate-pdf", async (req, res) => {

  try {

    const data = req.body

    console.log("Received request:", data)

    const templateMap = {
      pcos_veg: "pcos_veg_template.html",
      pcos_nonveg: "pcos_nonveg_template.html",
      basic_veg: "basic_veg_template.html",
      basic_nonveg: "basic_nonveg_template.html"
    }

    const templateFile = templateMap[data.plan_type]

    if (!templateFile) {
      return res.status(400).json({ error: "Invalid plan_type" })
    }

    const templatePath = new URL(`./templates/${templateFile}`, import.meta.url).pathname

    let html = fs.readFileSync(templatePath, "utf8")

    Object.keys(data).forEach(key => {
      html = html.replaceAll(`{{${key}}}`, data[key])
    })

    const browser = await puppeteer.launch({
      args: [...chromium.args, "--no-sandbox", "--disable-setuid-sandbox"],
      executablePath: await chromium.executablePath(),
      headless: true,
      defaultViewport: chromium.defaultViewport
    })

    const page = await browser.newPage()

    await page.setContent(html, { waitUntil: "networkidle0" })

    const pdf = await page.pdf({
      format: "A4",
      landscape: true,
      printBackground: true
    })

    await browser.close()

    console.log("PDF size:", pdf.length)

    if (!pdf || pdf.length < 1000) {
      throw new Error("PDF generation failed")
    }

    res.set({
      "Content-Type": "application/pdf"
    })

    res.send(pdf)

  } catch (err) {

    console.error("PDF error:", err)

    res.status(500).json({ error: err.message })

  }

})

const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
  console.log("PDF server running")
})