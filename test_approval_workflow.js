// Test script to verify admin approval workflow
// Run this with: node test_approval_workflow.js

import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:3001';

async function testWorkflow() {
    console.log('🧪 Testing Admin Approval Workflow\n');

    // Test 1: Register a new doctor
    console.log('1️⃣ Registering new doctor...');
    const registerResponse = await fetch(`${BASE_URL}/api/doctors/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            firstName: 'Test',
            middleName: 'A',
            lastName: 'Doctor',
            phoneNumber: '+1234567890',
            email: 'test.doctor@example.com',
            age: 35,
            gender: 'Male',
            hospitalLocation: 'Test Hospital',
            username: 'testdoc123',
            password: 'test123'
        })
    });
    const registerData = await registerResponse.json();
    console.log('✅ Registration:', registerData.message);
    console.log('   Status:', registerData.doctor?.status || 'N/A');
    
    if (!registerData.doctor?.id) {
        console.log('❌ Registration failed, stopping tests');
        return;
    }
    
    const doctorId = registerData.doctor.id;
    console.log('   Doctor ID:', doctorId, '\n');

    // Test 2: Try to login (should fail)
    console.log('2️⃣ Attempting login (should fail - pending approval)...');
    const loginResponse = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            username: 'testdoc123',
            password: 'test123',
            role: 'doctor'
        })
    });
    const loginData = await loginResponse.json();
    if (loginResponse.status === 403) {
        console.log('✅ Login blocked:', loginData.message, '\n');
    } else {
        console.log('❌ Login should have been blocked!\n');
    }

    // Test 3: Try to request QR code (should fail)
    console.log('3️⃣ Attempting QR code request (should fail - not approved)...');
    const qrRequestResponse = await fetch(`${BASE_URL}/api/qr/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            doctorId: doctorId,
            doctorName: 'Dr. Test Doctor'
        })
    });
    const qrRequestData = await qrRequestResponse.json();
    if (qrRequestResponse.status === 403) {
        console.log('✅ QR request blocked:', qrRequestData.message, '\n');
    } else {
        console.log('❌ QR request should have been blocked!\n');
    }

    // Test 4: Admin approves doctor
    console.log('4️⃣ Admin approving doctor...');
    const approveResponse = await fetch(`${BASE_URL}/api/admin/approve-doctor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctorId })
    });
    const approveData = await approveResponse.json();
    if (approveData.success) {
        console.log('✅ Doctor approved:', approveData.message, '\n');
    } else {
        console.log('❌ Doctor approval failed:', approveData.message, '\n');
    }

    // Test 5: Try login again (should succeed)
    console.log('5️⃣ Attempting login again (should succeed)...');
    const loginResponse2 = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            username: 'testdoc123',
            password: 'test123',
            role: 'doctor'
        })
    });
    const loginData2 = await loginResponse2.json();
    if (loginData2.success) {
        console.log('✅ Login successful! Token received.\n');
    } else {
        console.log('❌ Login failed:', loginData2.message, '\n');
    }

    // Test 6: Request QR code (should create pending request)
    console.log('6️⃣ Requesting QR code (should create pending request)...');
    const qrRequestResponse2 = await fetch(`${BASE_URL}/api/qr/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            doctorId: doctorId,
            doctorName: 'Dr. Test Doctor'
        })
    });
    const qrRequestData2 = await qrRequestResponse2.json();
    if (qrRequestData2.success && qrRequestData2.status === 'pending') {
        console.log('✅ QR request created:', qrRequestData2.message);
        console.log('   Status:', qrRequestData2.status, '\n');
    } else {
        console.log('❌ QR request failed:', qrRequestData2.message, '\n');
    }

    // Test 7: Admin approves QR request
    console.log('7️⃣ Admin approving QR code request...');
    const approveQRResponse = await fetch(`${BASE_URL}/api/admin/approve-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctorId })
    });
    const approveQRData = await approveQRResponse.json();
    if (approveQRData.success) {
        console.log('✅ QR code generated!');
        console.log('   QR Code URL:', approveQRData.request?.qr_code || 'N/A');
        console.log('   Image URL:', approveQRData.request?.qr_code_image_url || 'N/A', '\n');
    } else {
        console.log('❌ QR approval failed:', approveQRData.message, '\n');
    }

    // Test 8: Check QR status
    console.log('8️⃣ Checking QR code status...');
    const statusResponse = await fetch(`${BASE_URL}/api/qr/status/${doctorId}`);
    const statusData = await statusResponse.json();
    console.log('✅ QR Status:', statusData.status);
    if (statusData.qr_code) {
        console.log('   QR Code exists:', statusData.qr_code, '\n');
    }

    console.log('🎉 Workflow test complete!');
}

// Run the test
testWorkflow().catch(console.error);
