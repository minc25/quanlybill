
import { Injectable, OnModuleInit } from '@nestjs/common';
import * as admin from 'firebase-admin';

@Injectable()
export class FirebaseService implements OnModuleInit {
  private bucket: any;

  onModuleInit() {
    this.initializeFirebase();
  }

  private initializeFirebase() {
    try {
      if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        console.warn('⚠️ WARNING: GOOGLE_APPLICATION_CREDENTIALS missing. Firebase Upload will be mocked.');
      }

      if (admin.apps.length === 0) {
        admin.initializeApp({
          credential: admin.credential.applicationDefault(),
          storageBucket: process.env.FIREBASE_STORAGE_BUCKET || 'billflow-app.appspot.com',
        });
      }
      this.bucket = admin.storage().bucket();
      console.log('✅ Firebase Admin Initialized');
    } catch (error) {
      console.error('❌ Firebase init failed:', error);
    }
  }

  /**
   * Upload base64 image to Firebase Storage
   * @param base64String Raw base64 string (with or without data:image/ prefix)
   * @param path Folder path in bucket
   */
  async uploadImage(base64String: string, path: string = 'bills'): Promise<string> {
    // 1. Mock upload if no credentials (cho môi trường dev không có key thật)
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      console.log('⚠️ Mocking upload for:', path);
      return `https://mock-storage.com/${path}/${Date.now()}.jpg`;
    }

    try {
      // 2. Strip metadata prefix if present
      const matches = base64String.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      const buffer = matches ? Buffer.from(matches[2], 'base64') : Buffer.from(base64String, 'base64');
      
      const filename = `${path}/${Date.now()}-${Math.round(Math.random() * 1000)}.jpg`;
      const file = this.bucket.file(filename);

      await file.save(buffer, {
        metadata: { contentType: 'image/jpeg' },
        public: true, // Make public for simple access
      });

      // 3. Return Public URL
      return `https://storage.googleapis.com/${this.bucket.name}/${filename}`;
    } catch (error) {
      console.error('Upload failed:', error);
      throw new Error('Upload failed');
    }
  }
}
