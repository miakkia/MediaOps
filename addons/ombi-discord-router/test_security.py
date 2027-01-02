import os
import unittest
from unittest.mock import patch, Mock
import contextlib
import io

import provider_router as router
import app as core


class RouterSecurityTests(unittest.TestCase):
    def test_provider_authentication(self):
        for provider in ("ombi", "seerr"):
            for mode, token, supplied, expected in (
                ("off", "", "", True),
                ("optional", "secret", "", True),
                ("optional", "secret", "wrong", False),
                ("required", "secret", "", False),
                ("required", "secret", "admin' --", False),
                ("required", "secret", "secret", True),
                ("required", "secret", "é", False),
                ("optional", "", "", False),
            ):
                with self.subTest(provider=provider, mode=mode, supplied=supplied):
                    with patch.dict(os.environ, {
                        f"{provider.upper()}_WEBHOOK_AUTH": mode,
                        f"{provider.upper()}_WEBHOOK_TOKEN": token,
                    }):
                        with router.app.test_request_context(
                            f"/{provider}", headers={router.AUTH_HEADER: supplied}
                        ):
                            self.assertEqual(router._authorized(provider), expected)

    def test_invalid_mode_fails_closed(self):
        with patch.dict(os.environ, {"OMBI_WEBHOOK_AUTH": "typo"}):
            with self.assertRaises(RuntimeError):
                router._auth_mode("ombi")

    def test_unauthorized_request_does_not_leak_token(self):
        with patch.dict(os.environ, {
            "SEERR_WEBHOOK_AUTH": "required",
            "SEERR_WEBHOOK_TOKEN": "private-canary",
        }):
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                response = router.app.test_client().post(
                    "/seerr", json={"subject": "admin' --"},
                    headers={router.AUTH_HEADER: "wrong-canary"},
                )
            self.assertEqual(response.status_code, 401)
            for secret in ("private-canary", "wrong-canary"):
                self.assertNotIn(secret, response.get_data(as_text=True))
                self.assertNotIn(secret, output.getvalue())

    def test_webhook_mentions_and_redirects_disabled(self):
        with patch.object(core.requests, "post", return_value=Mock(status_code=204)) as post:
            payload = {"content": "@everyone <@123>", "allowed_mentions": {"parse": ["everyone"]}}
            core.discord_post("https://discord.invalid/webhook", payload)
            self.assertEqual(post.call_args.kwargs["json"]["allowed_mentions"], {"parse": []})
            self.assertFalse(post.call_args.kwargs["allow_redirects"])
            self.assertEqual(payload["allowed_mentions"], {"parse": ["everyone"]})


if __name__ == "__main__":
    unittest.main()
