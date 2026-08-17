import hashlib
import hmac
import time

# Điền Partner Key thật của bạn vào đây (không chia sẻ cho ai)
PARTNER_ID = 1240558
PARTNER_KEY = "shpk624848684f4b4a72636c684361576c57525348707a56746f765a436b516e"

print("repr key:", repr(PARTNER_KEY))
print("length:", len(PARTNER_KEY))
la_chars = [(i, c, ord(c)) for i, c in enumerate(PARTNER_KEY) if ord(c) > 127 or not c.isprintable()]
print("ký tự bất thường:", la_chars)

HOST = "https://partner.test-stable.shopeemobile.com"
PATH = "/api/v2/shop/auth_partner"
REDIRECT_URL = "https://webhook.site/6a42e230-442e-457e-bf35-91080299f967"

timestamp = int(time.time())
base_string = f"{PARTNER_ID}{PATH}{timestamp}"
sign = hmac.new(PARTNER_KEY.encode("utf-8"), base_string.encode("utf-8"), hashlib.sha256).hexdigest()

auth_url = f"{HOST}{PATH}?partner_id={PARTNER_ID}&timestamp={timestamp}&sign={sign}&redirect={REDIRECT_URL}"

print("base_string:", base_string)
print("sign:", sign)
print("\nLink ủy quyền:")
print(auth_url)