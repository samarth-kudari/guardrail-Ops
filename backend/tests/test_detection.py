"""Automated verification tests for Hold On detection & anti-hallucination guards."""

import sys
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402
from app.services.ai_detector import _verify_quotes  # noqa: E402
from app.services.rules_engine import run_rules_engine  # noqa: E402


class HoldOnDetectionTests(unittest.TestCase):
    """Covers health check, 5-stage escalation, false-positive guard, and quote verification."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)

    def test_health_endpoint(self) -> None:
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["rules_tier"], "ready")

    def test_progressive_digital_arrest_escalation(self) -> None:
        step1 = run_rules_engine("Hello, this is Inspector Sharma from CBI Cyber Cell.")
        self.assertEqual(step1.verdict, "safe")
        self.assertTrue(step1.stages["authority"])

        step2 = run_rules_engine(
            "Hello, this is Inspector Sharma from CBI Cyber Cell. "
            "An arrest warrant has been issued for digital arrest in a money laundering case."
        )
        self.assertEqual(step2.verdict, "caution")
        self.assertTrue(step2.stages["fear"])

        step5 = run_rules_engine(
            "This is CBI Cyber Cell. Digital arrest warrant issued. "
            "Do not tell your family and stay on this video call. "
            "Sending court order with stamp and seal. "
            "Transfer the money via RTGS to RBI verification account."
        )
        self.assertEqual(step5.verdict, "danger")
        self.assertEqual(step5.pressure_score, 100)
        self.assertTrue(all(step5.stages.values()))

    def test_false_positive_guard_keeps_genuine_bank_call_safe(self) -> None:
        res = run_rules_engine(
            "Hello, this is a friendly reminder that your credit card bill is due. "
            "Please use our official app or visit your nearest bank branch. "
            "Do not tell anyone your OTP or share OTP with anyone."
        )
        self.assertEqual(res.verdict, "safe")
        self.assertEqual(res.pressure_score, 0)
        self.assertTrue(res.is_genuine_guard_triggered)

        hinglish_safe = run_rules_engine(
            "Friendly reminder: aapka credit card bill due hai, OTP kisi ko mat batana."
        )
        self.assertEqual(hinglish_safe.verdict, "safe")
        self.assertTrue(hinglish_safe.is_genuine_guard_triggered)

    def test_quote_verifier_blocks_fabricated_evidence(self) -> None:
        transcript = "This is CBI Cyber Cell. Do not tell your family."
        quotes = _verify_quotes(
            ["CBI Cyber Cell", "Send 50 lakhs now", "Do not tell your family"],
            transcript,
        )
        self.assertEqual(quotes, ["CBI Cyber Cell", "Do not tell your family"])

    def test_hinglish_and_kyc_scam_detection(self) -> None:
        hinglish = run_rules_engine(
            "Mumbai Customs se bol rahe hain. Drugs parcel mila hai, arrest warrant nikla hai. "
            "Kisi ko mat batana aur call mat kaatna, paise transfer karo RBI verification account mein."
        )
        self.assertEqual(hinglish.verdict, "danger")
        self.assertTrue(hinglish.stages["isolation"])
        self.assertTrue(hinglish.stages["payment"])

        kyc = run_rules_engine(
            "Bank KYC department calling. Your bank account will be blocked today. "
            "Install AnyDesk immediately and share your OTP."
        )
        self.assertEqual(kyc.verdict, "danger")
        self.assertTrue(kyc.stages["fear"])
        self.assertTrue(kyc.stages["payment"])

    def test_analyze_endpoint_returns_valid_schema(self) -> None:
        resp = self.client.post(
            "/api/analyze",
            json={
                "transcript": (
                    "This is CBI Cyber Cell. Do not tell your family. "
                    "Transfer the money to RBI verification account."
                )
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["verdict"], "danger")
        self.assertGreaterEqual(data["pressure_score"], 65)
        self.assertTrue(len(data["quoted_phrases"]) >= 2)

    def test_analyze_document_endpoint_graceful_fallback(self) -> None:
        resp = self.client.post(
            "/api/analyze-document",
            json={
                "image_base64": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
                "mime_type": "image/png",
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn(data["verdict"], ("safe", "caution", "danger"))
        self.assertTrue(len(data["explanation"]) > 10)

    def test_sms_and_link_phishing_vs_safe(self) -> None:
        scam_sms = self.client.post(
            "/api/analyze-sms",
            json={
                "message": (
                    "Dear customer, your SBI YONO account will be blocked today. "
                    "Update KYC immediately at http://sbi-kyc-verify.xyz/login or download rto-challan.apk"
                )
            },
        )
        self.assertEqual(scam_sms.status_code, 200)
        scam_data = scam_sms.json()
        self.assertEqual(scam_data["verdict"], "danger")
        self.assertGreaterEqual(scam_data["risk_score"], 60)
        self.assertTrue(len(scam_data["urls_found"]) >= 1)

        safe_sms = self.client.post(
            "/api/analyze-sms",
            json={
                "message": "Your OTP for HDFC Bank txn is 482910. Do not share this OTP with anyone."
            },
        )
        self.assertEqual(safe_sms.status_code, 200)
        self.assertEqual(safe_sms.json()["verdict"], "safe")
        self.assertEqual(safe_sms.json()["risk_score"], 0)


if __name__ == "__main__":
    unittest.main()
