"""Railway entry point. Apply migrations before starting one API/sync worker."""
import os
import subprocess
import sys
import uvicorn

if __name__ == '__main__':
    subprocess.run([sys.executable, '-m', 'alembic', 'upgrade', 'head'], check=True)
    uvicorn.run('app.main:app', host='0.0.0.0', port=int(os.environ.get('PORT', '8000')))
