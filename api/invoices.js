import { Redis } from '@upstash/redis';

// Initialize the Redis client from environment variables set in Vercel
const redis = Redis.fromEnv();

// This is the main serverless function that Vercel will run
export default async function handler(request, response) {
  const { method, body, query } = request;

  try {
    switch (method) {
      // --- Handles GET requests to /api/invoices ---
      case 'GET': {
        const allInvoices = await redis.get('all_invoices') || [];

        if (query.id) {
          // If an ID is in the URL (e.g., /api/invoices?id=123), find that specific invoice
          const invoice = allInvoices.find(inv => inv.id == query.id);
          if (invoice) {
            return response.status(200).json(invoice);
          } else {
            return response.status(404).json({ message: 'Invoice not found' });
          }
        } else {
          // If no ID, return all invoices
          return response.status(200).json(allInvoices);
        }
      }

      // --- Handles POST requests to /api/invoices ---
      case 'POST': {
        const invoiceData = body;
        if (!invoiceData || !invoiceData.id) {
            return response.status(400).json({ message: 'Invalid invoice data provided.' });
        }

        let allInvoices = await redis.get('all_invoices') || [];
        const existingIndex = allInvoices.findIndex(inv => inv.id === invoiceData.id);

        if (existingIndex > -1) {
          // If invoice already exists, update it
          allInvoices[existingIndex] = invoiceData;
        } else {
          // Otherwise, add it as a new invoice
          allInvoices.push(invoiceData);
        }
        
        // Save the entire updated list back to Redis
        await redis.set('all_invoices', allInvoices);
        return response.status(200).json({ message: 'Invoice saved successfully!', invoice: invoiceData });
      }

      // --- Handles DELETE requests to /api/invoices ---
      case 'DELETE': {
        const { id } = body;
        if (!id) {
            return response.status(400).json({ message: 'Invoice ID is required for deletion.' });
        }
        
        let allInvoices = await redis.get('all_invoices') || [];
        const invoicesAfterDeletion = allInvoices.filter(inv => inv.id !== id);
        
        // Save the filtered list (without the deleted invoice) back to Redis
        await redis.set('all_invoices', invoicesAfterDeletion);
        return response.status(200).json({ message: 'Invoice deleted successfully!' });
      }

      // --- Handle other unallowed HTTP methods ---
      default:
        response.setHeader('Allow', ['GET', 'POST', 'DELETE']);
        return response.status(405).end(`Method ${method} Not Allowed`);
    }
  } catch (error) {
    console.error('API Error:', error);
    return response.status(500).json({ message: 'An internal server error occurred.' });
  }
}
