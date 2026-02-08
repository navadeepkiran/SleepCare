#!/bin/bash

echo "🧪 Testing Complete Admin Approval Workflow"
echo "==========================================="
echo ""

BASE_URL="http://localhost:3001"

# Generate random username to avoid conflicts
RANDOM_NUM=$RANDOM
USERNAME="testdoc_$RANDOM_NUM"
EMAIL="testdoc_$RANDOM_NUM@test.com"
PHONE="+91999$RANDOM_NUM"

echo "📝 Test Doctor Credentials:"
echo "   Username: $USERNAME"
echo "   Email: $EMAIL"
echo ""

# Step 1: Register a new doctor
echo "1️⃣  Registering new doctor..."
REGISTER_RESPONSE=$(curl -s -X POST "$BASE_URL/api/doctors/register" \
  -H "Content-Type: application/json" \
  -d "{
    \"firstName\": \"Test\",
    \"lastName\": \"Doctor\",
    \"phoneNumber\": \"$PHONE\",
    \"email\": \"$EMAIL\",
    \"age\": 35,
    \"gender\": \"Male\",
    \"hospitalLocation\": \"Test Hospital\",
    \"username\": \"$USERNAME\",
    \"password\": \"test123\"
  }")

echo "Response: $REGISTER_RESPONSE"
DOCTOR_ID=$(echo "$REGISTER_RESPONSE" | grep -o '"id":"[^"]*' | cut -d'"' -f4)
DOCTOR_STATUS=$(echo "$REGISTER_RESPONSE" | grep -o '"status":"[^"]*' | cut -d'"' -f4)

if [ -z "$DOCTOR_ID" ]; then
  echo "❌ Registration failed!"
  exit 1
fi

echo "✅ Registered! Doctor ID: $DOCTOR_ID"
echo "✅ Status: $DOCTOR_STATUS"
echo ""

# Step 2: Try to login (should fail - pending)
echo "2️⃣  Attempting login (should fail - pending approval)..."
LOGIN_RESPONSE=$(curl -s -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{
    \"username\": \"$USERNAME\",
    \"password\": \"test123\",
    \"role\": \"doctor\"
  }")

echo "Response: $LOGIN_RESPONSE"
if echo "$LOGIN_RESPONSE" | grep -q "pending"; then
  echo "✅ Login correctly blocked!"
else
  echo "❌ Login should have been blocked!"
fi
echo ""

# Step 3: Check pending doctors list
echo "3️⃣  Checking admin pending doctors list..."
PENDING_RESPONSE=$(curl -s "$BASE_URL/api/admin/pending-doctors")
echo "Response: $PENDING_RESPONSE"
if echo "$PENDING_RESPONSE" | grep -q "$DOCTOR_ID"; then
  echo "✅ Doctor appears in pending list!"
else
  echo "❌ Doctor not in pending list!"
fi
echo ""

# Step 4: Admin approves doctor
echo "4️⃣  Admin approving doctor..."
APPROVE_RESPONSE=$(curl -s -X POST "$BASE_URL/api/admin/approve-doctor" \
  -H "Content-Type: application/json" \
  -d "{\"doctorId\": \"$DOCTOR_ID\"}")

echo "Response: $APPROVE_RESPONSE"
if echo "$APPROVE_RESPONSE" | grep -q "success"; then
  echo "✅ Doctor approved!"
else
  echo "❌ Doctor approval failed!"
fi
echo ""

# Step 5: Try login again (should succeed)
echo "5️⃣  Attempting login again (should succeed)..."
LOGIN_RESPONSE2=$(curl -s -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{
    \"username\": \"$USERNAME\",
    \"password\": \"test123\",
    \"role\": \"doctor\"
  }")

echo "Response: $LOGIN_RESPONSE2"
if echo "$LOGIN_RESPONSE2" | grep -q "success"; then
  echo "✅ Login successful!"
else
  echo "❌ Login failed after approval!"
fi
echo ""

# Step 6: Request QR code
echo "6️⃣  Requesting QR code..."
QR_REQUEST_RESPONSE=$(curl -s -X POST "$BASE_URL/api/qr/request" \
  -H "Content-Type: application/json" \
  -d "{
    \"doctorId\": \"$DOCTOR_ID\",
    \"doctorName\": \"Dr. Test Doctor\"
  }")

echo "Response: $QR_REQUEST_RESPONSE"
if echo "$QR_REQUEST_RESPONSE" | grep -q "pending"; then
  echo "✅ QR request created (pending approval)!"
else
  echo "❌ QR request failed!"
fi
echo ""

# Step 7: Check QR status
echo "7️⃣  Checking QR status..."
QR_STATUS_RESPONSE=$(curl -s "$BASE_URL/api/qr/status/$DOCTOR_ID")
echo "Response: $QR_STATUS_RESPONSE"
if echo "$QR_STATUS_RESPONSE" | grep -q "pending"; then
  echo "✅ QR status shows pending!"
else
  echo "❌ QR status incorrect!"
fi
echo ""

# Step 8: Check pending QR requests
echo "8️⃣  Checking admin pending QR requests..."
PENDING_QR_RESPONSE=$(curl -s "$BASE_URL/api/admin/pending-requests")
echo "Response: $PENDING_QR_RESPONSE"
if echo "$PENDING_QR_RESPONSE" | grep -q "$DOCTOR_ID"; then
  echo "✅ QR request in pending list!"
else
  echo "❌ QR request not in pending list!"
fi
echo ""

# Step 9: Admin approves QR request
echo "9️⃣  Admin approving QR request..."
APPROVE_QR_RESPONSE=$(curl -s -X POST "$BASE_URL/api/admin/approve-request" \
  -H "Content-Type: application/json" \
  -d "{\"doctorId\": \"$DOCTOR_ID\"}")

echo "Response: $APPROVE_QR_RESPONSE"
if echo "$APPROVE_QR_RESPONSE" | grep -q "success"; then
  echo "✅ QR code generated!"
else
  echo "❌ QR approval failed!"
fi
echo ""

# Step 10: Check final QR status
echo "🔟 Checking final QR status..."
QR_STATUS_FINAL=$(curl -s "$BASE_URL/api/qr/status/$DOCTOR_ID")
echo "Response: $QR_STATUS_FINAL"
if echo "$QR_STATUS_FINAL" | grep -q "generated"; then
  echo "✅ QR code is now generated!"
else
  echo "❌ QR code not generated!"
fi
echo ""

echo "=========================================="
echo "🎉 Test Complete!"
echo "=========================================="
